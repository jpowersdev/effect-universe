import {
  Array,
  type Cause,
  Console,
  DateTime,
  Duration,
  Effect,
  Fiber,
  Option,
  Order,
  Queue,
  Record,
  Schema,
  Stream,
  String
} from "effect"
import {
  buildPackageIdentities,
  classifyDepAndRole,
  classifyHealth,
  computeEcosystemDependents,
  countExternalHumanContributors,
  daysBetween,
  detectEffectTarget,
  type EffectDepKind,
  EffectDepKindSchema,
  EffectTargetSchema,
  extractPrimaryCommitAuthors,
  filterHumanLogins,
  getScope,
  HealthStatusSchema,
  isRepoOwnershipMismatch,
  type PackageRole,
  PackageRoleSchema,
  parseEpochMillis,
  resolveFirstHumanPublisher,
  selectPackumentVersion
} from "./Analysis.ts"
import {
  extractGitHubRepo,
  GitHub,
  type GitHubRepoMetrics,
  GitHubRepoMetricsSchema,
  type GitHubRepositorySnapshot
} from "./GitHub.ts"
import { type EffectTimeline, Npm, type NpmPackumentSummary, NpmReleasesSchema } from "./Npm.ts"

export const IndexedPackageSchema = Schema.Struct({
  name: Schema.String,
  distTag: Schema.optional(Schema.String),
  latestVersion: Schema.String,
  description: Schema.String,
  keywords: Schema.Array(Schema.String),
  latestPublishedAt: Schema.String,
  createdAt: Schema.String,
  ageDays: Schema.Finite,
  daysSincePublish: Schema.Finite,
  versionCount: Schema.Finite,
  role: PackageRoleSchema,
  effectDepKind: EffectDepKindSchema,
  effectRange: Schema.NullOr(Schema.String),
  effectTarget: EffectTargetSchema,
  satisfiesLatestV4: Schema.Boolean,
  satisfiesLatestV3: Schema.Boolean,
  effectMinorsBehindV4: Schema.Finite,
  health: HealthStatusSchema,
  healthReasons: Schema.Array(Schema.String),
  npmDeprecated: Schema.Boolean,
  hasProvenance: Schema.NullOr(Schema.Boolean),
  weeklyDownloads: Schema.NullOr(Schema.Finite),
  releaseWeeksLast90d: Schema.NullOr(Schema.Finite),
  totalReleaseWeeks: Schema.NullOr(Schema.Finite),
  releaseMonthsLast180d: Schema.NullOr(Schema.Finite),
  totalReleaseMonths: Schema.NullOr(Schema.Finite),
  survivedV4Migration: Schema.Boolean,
  ecosystemDependents: Schema.Finite,
  repoOwnershipMismatch: Schema.Boolean,
  homepage: Schema.NullOr(Schema.String),
  repositoryUrl: Schema.NullOr(Schema.String),
  license: Schema.NullOr(Schema.String),
  authorKey: Schema.String,
  github: Schema.NullOr(GitHubRepoMetricsSchema)
})
export type IndexedPackage = typeof IndexedPackageSchema.Type

export const IndexDocumentSchema = Schema.Struct({
  generatedAt: Schema.String,
  effectContext: Schema.Struct({
    latestV4: Schema.String,
    latestV3: Schema.String,
    v4GaDate: Schema.String
  }),
  packages: Schema.Array(IndexedPackageSchema)
})
export type IndexDocument = typeof IndexDocumentSchema.Type

export const ReleasesDocumentSchema = Schema.Struct({
  generatedAt: Schema.String,
  packages: Schema.Record(Schema.String, NpmReleasesSchema)
})
export type ReleasesDocument = typeof ReleasesDocumentSchema.Type

interface AnalyzedPackage {
  readonly npm: NpmPackumentSummary
  readonly role: PackageRole
  readonly effectDepKind: EffectDepKind
  readonly effectRange: string | null
  readonly githubRepo: string | null
  readonly npmCreator: string | null
  readonly npmMaintainers: ReadonlyArray<string>
}

export const CollectionReportSchema = Schema.Struct({
  generatedAt: Schema.String,
  counts: Schema.Struct({
    discovered: Schema.Finite,
    knownSkippedStage1: Schema.Finite,
    stage1Checked: Schema.Finite,
    stage1Matched: Schema.Finite,
    stage1Rejected: Schema.Finite,
    stage1Deferred: Schema.Finite,
    stage2Hydrated: Schema.Finite,
    stage2NotEffect: Schema.Finite,
    stage2Failed: Schema.Finite
  }),
  stage1Deferred: Schema.Array(Schema.Struct({
    name: Schema.String,
    status: Schema.Finite
  })),
  stage1Rejected: Schema.Array(Schema.String),
  stage2NotEffect: Schema.Array(Schema.String),
  stage2Failed: Schema.Array(Schema.String)
})
export type CollectionReport = typeof CollectionReportSchema.Type

interface CandidateCheckResult {
  readonly name: string
  readonly matched: Option.Option<string>
  readonly status: number
  readonly ok: boolean
}

const checkCandidate = Effect.fn("Indexer.checkCandidate")(function*(
  name: string,
  prevByName: ReadonlyMap<string, IndexedPackage>
): Effect.fn.Return<CandidateCheckResult, never, Npm> {
  const npm = yield* Npm
  const res = yield* npm.fetchLatestManifest(name)
  if (Option.isNone(res.doc)) {
    const matched = !res.ok && res.status !== 404 && prevByName.has(name)
      ? Option.some(name)
      : Option.none()
    return { name, matched, status: res.status, ok: res.ok }
  }
  const { role } = classifyDepAndRole(res.doc.value)
  const matched = role === "built_for_effect" || role === "effect_tooling"
    ? Option.some(name)
    : Option.none()
  return { name, matched, status: res.status, ok: res.ok }
})

type HydrateOutcome =
  | { readonly kind: "ok"; readonly pkg: AnalyzedPackage }
  | { readonly kind: "not_effect"; readonly name: string }
  | { readonly kind: "failed"; readonly name: string }

const hydratePackage = Effect.fn("Indexer.hydratePackage")(function*(
  name: string,
  nowMs: number,
  nowIso: string,
  timeline: EffectTimeline
): Effect.fn.Return<HydrateOutcome, never, Npm> {
  const npm = yield* Npm
  const pkgOpt = yield* npm.fetchPackument(
    name,
    nowMs,
    nowIso,
    (input) => selectPackumentVersion(input, timeline, nowMs)
  )
  if (Option.isNone(pkgOpt)) return { kind: "failed", name }
  const packument = pkgOpt.value
  const { effectDepKind, effectRange, role } = classifyDepAndRole(packument.latestDoc)
  if (role !== "built_for_effect" && role !== "effect_tooling") {
    return { kind: "not_effect", name }
  }

  return {
    kind: "ok",
    pkg: {
      npm: packument,
      role,
      effectDepKind,
      effectRange,
      githubRepo: extractGitHubRepo(packument.repositoryUrl, packument.homepage),
      npmCreator: resolveFirstHumanPublisher(packument.earlyPublishers),
      npmMaintainers: filterHumanLogins(packument.rawMaintainers)
    }
  }
})

const compareIndexedPackage: Order.Order<IndexedPackage> = Order.mapInput(
  Order.String,
  (pkg) => pkg.name
)

interface ScopedDownloadCandidate {
  readonly name: string
  readonly repoKey: string
  readonly stars: number
  readonly releaseWeeksLast90d: number
  readonly versionCount: number
}

const compareScopedWithinRepo: Order.Order<ScopedDownloadCandidate> = (a, b) => {
  const aCore = String.endsWith("/core")(a.name) ? 1 : 0
  const bCore = String.endsWith("/core")(b.name) ? 1 : 0
  if (aCore !== bCore) return bCore > aCore ? 1 : -1
  if (a.releaseWeeksLast90d !== b.releaseWeeksLast90d) {
    return b.releaseWeeksLast90d > a.releaseWeeksLast90d ? 1 : -1
  }
  if (a.versionCount !== b.versionCount) {
    return b.versionCount > a.versionCount ? 1 : -1
  }
  return a.name.length < b.name.length ? -1 : a.name.length > b.name.length ? 1 : 0
}

const compareDownloadCandidate: Order.Order<ScopedDownloadCandidate> = (a, b) =>
  b.stars > a.stars ? 1 : b.stars < a.stars ? -1 : compareScopedWithinRepo(a, b)

/**
 * Full Effect-native collection pipeline:
 *   npm discovery + known packages -> /latest filter (with 404 beta-only fallback)
 *   -> full packument + cadence + provenance -> weekly downloads (with 429 retry + prior fallback)
 *   -> GitHub GraphQL (metadata, 90d commits, external human PR/issues)
 */
interface KnownRepoGrouping {
  readonly ordered: ReadonlyArray<string>
  readonly prevRepoByName: ReadonlyMap<string, string>
  readonly countByPrevRepo: ReadonlyMap<string, number>
}

const groupKnownCandidatesByPrevRepo = (
  knownCandidates: ReadonlyArray<string>,
  prevByName: ReadonlyMap<string, IndexedPackage>
): KnownRepoGrouping => {
  const prevRepoByName = new Map<string, string>()
  const countByPrevRepo = new Map<string, number>()
  const byPrevRepo = new Map<string, Array<string>>()
  const withoutPrevRepo: Array<string> = []

  for (const name of knownCandidates) {
    const prevRepo = prevByName.get(name)?.github?.repo
    if (prevRepo !== undefined && prevRepo.length > 0) {
      const repoKey = String.toLowerCase(prevRepo)
      prevRepoByName.set(name, repoKey)
      countByPrevRepo.set(repoKey, (countByPrevRepo.get(repoKey) ?? 0) + 1)
      const list = byPrevRepo.get(repoKey) ?? []
      list.push(name)
      byPrevRepo.set(repoKey, list)
    } else {
      withoutPrevRepo.push(name)
    }
  }

  return {
    ordered: [...Array.flatten([...byPrevRepo.values()]), ...withoutPrevRepo],
    prevRepoByName,
    countByPrevRepo
  }
}

const selectScopedDownloadTargetsForRepo = (
  repoKey: string,
  repoPkgs: ReadonlyArray<AnalyzedPackage>,
  ghEntry: GitHubRepositorySnapshot,
  nowMs: number,
  timeline: EffectTimeline
): ReadonlyArray<ScopedDownloadCandidate> => {
  if (ghEntry.metrics.archived || repoPkgs.length === 0) return []
  const candidates: Array<ScopedDownloadCandidate> = []
  for (const h of repoPkgs) {
    if (!String.startsWith("@")(h.npm.name) || h.npm.npmDeprecated) continue
    const vt = detectEffectTarget(h.effectRange, h.npm.latestPublishedAt, timeline)
    const eligibleTarget = vt.target === "v4" ||
      vt.target === "v3+v4" ||
      h.role === "effect_tooling" ||
      vt.target === "unknown"
    if (!eligibleTarget) continue
    const daysSincePublish = daysBetween(h.npm.latestPublishedAt, nowMs)
    const healthInfo = classifyHealth(h.npm.npmDeprecated, vt.target, daysSincePublish, ghEntry.metrics)
    if (healthInfo.health !== "active") continue
    candidates.push({
      name: h.npm.name,
      repoKey,
      stars: ghEntry.metrics.stars,
      releaseWeeksLast90d: h.npm.releaseWeeksLast90d,
      versionCount: h.npm.versionCount
    })
  }
  if (candidates.length === 0) return []
  const sorted = Array.sort(candidates, compareScopedWithinRepo)
  const first = Option.getOrUndefined(Array.head(sorted))
  const cap = first !== undefined && first.stars > 0 ? 2 : 1
  return Array.take(sorted, cap)
}

interface PipelineResult {
  readonly hydrated: ReadonlyArray<AnalyzedPackage>
  readonly excludedNames: ReadonlySet<string>
  readonly failedNames: ReadonlyArray<string>
  readonly ghMap: ReadonlyMap<string, GitHubRepositorySnapshot>
  readonly downloads: ReadonlyMap<string, number | null>
}

const runPipelinedHydration = Effect.fn("Indexer.runPipelinedHydration")(function*(options: {
  readonly matchedNewNames: ReadonlyArray<string>
  readonly knownGrouping: KnownRepoGrouping
  readonly fallbackDownloads: ReadonlyMap<string, number | null>
  readonly nowMs: number
  readonly nowIso: string
  readonly timeline: EffectTimeline
}): Effect.fn.Return<PipelineResult, never, Npm | GitHub> {
  const npm = yield* Npm
  const github = yield* GitHub
  const totalCount = options.matchedNewNames.length + options.knownGrouping.ordered.length
  yield* Console.log(`[stage2] Hydrating full packuments for ${totalCount} packages (pipelined)...`)

  const hydrated: Array<AnalyzedPackage> = []
  const excludedNames = new Set<string>()
  const failedNames: Array<string> = []
  const ghMap = new Map<string, GitHubRepositorySnapshot>()
  const downloads = new Map<string, number | null>()

  yield* Effect.scoped(
    Effect.gen(function*() {
      const githubQueue = yield* Queue.unbounded<string, Cause.Done>()
      const unscopedDownloadQueue = yield* Queue.unbounded<string, Cause.Done>()
      const scopedDownloadQueue = yield* Queue.unbounded<string, Cause.Done>()

      const seenRepos = new Set<string>()
      const hydratedByRepo = new Map<string, Array<AnalyzedPackage>>()
      const remainingByPrevRepo = new Map(options.knownGrouping.countByPrevRepo)
      const enqueuedScopedRepos = new Set<string>()
      let newHydratedDone = false
      let stage2Done = false

      const tryFlushRepoScopedDownloads = (repoKey: string): Effect.Effect<void> => {
        if (enqueuedScopedRepos.has(repoKey)) return Effect.void
        const ghEntry = ghMap.get(repoKey)
        if (ghEntry === undefined) return Effect.void
        const ready = stage2Done ||
          (newHydratedDone && remainingByPrevRepo.has(repoKey) && (remainingByPrevRepo.get(repoKey) ?? 0) === 0)
        if (!ready) return Effect.void
        enqueuedScopedRepos.add(repoKey)
        const selected = selectScopedDownloadTargetsForRepo(
          repoKey,
          hydratedByRepo.get(repoKey) ?? [],
          ghEntry,
          options.nowMs,
          options.timeline
        )
        if (selected.length === 0) return Effect.void
        return Effect.asVoid(Queue.offerAll(scopedDownloadQueue, Array.map(selected, (c) => c.name)))
      }

      const githubFiber = yield* Stream.fromQueue(githubQueue).pipe(
        Stream.groupedWithin(25, Duration.seconds(2)),
        Stream.runForEach((batch) =>
          Effect.gen(function*() {
            const repos = Array.fromIterable(batch)
            if (repos.length === 0) return
            const batchMap = yield* github.fetchRepositories(repos, options.nowMs, options.nowIso)
            for (const [key, snapshot] of batchMap) {
              ghMap.set(key, snapshot)
            }
            for (const repoKey of repos) {
              yield* tryFlushRepoScopedDownloads(repoKey)
            }
          })
        ),
        Effect.forkScoped
      )

      const makeDownloadFiber = (queue: Queue.Queue<string, Cause.Done>, batchSize: number) =>
        Stream.fromQueue(queue).pipe(
          Stream.groupedWithin(batchSize, Duration.seconds(5)),
          Stream.runForEach((batch) => {
            const names = Array.fromIterable(batch)
            if (names.length === 0) return Effect.void
            return npm.fetchWeeklyDownloads(names, options.fallbackDownloads).pipe(
              Effect.tap((batchMap) =>
                Effect.sync(() => {
                  for (const [k, v] of batchMap) {
                    downloads.set(k, v)
                  }
                })
              )
            )
          }),
          Effect.forkScoped
        )

      const unscopedFiber = yield* makeDownloadFiber(unscopedDownloadQueue, 100)
      const scopedFiber = yield* makeDownloadFiber(scopedDownloadQueue, 50)

      let stage2Checked = 0
      let stage2Failed = 0
      const processHydrated = (name: string, trackPrevRepo: boolean) =>
        hydratePackage(name, options.nowMs, options.nowIso, options.timeline).pipe(
          Effect.tap((outcome) =>
            Effect.gen(function*() {
              stage2Checked += 1
              if (outcome.kind === "failed") {
                stage2Failed += 1
                failedNames.push(outcome.name)
              } else if (outcome.kind === "not_effect") {
                excludedNames.add(outcome.name)
              } else {
                const pkg = outcome.pkg
                hydrated.push(pkg)
                if (!String.startsWith("@")(pkg.npm.name)) {
                  yield* Queue.offer(unscopedDownloadQueue, pkg.npm.name)
                }
                if (pkg.githubRepo !== null) {
                  const repoKey = String.toLowerCase(pkg.githubRepo)
                  const list = hydratedByRepo.get(repoKey) ?? []
                  list.push(pkg)
                  hydratedByRepo.set(repoKey, list)
                  if (!seenRepos.has(repoKey)) {
                    seenRepos.add(repoKey)
                    yield* Queue.offer(githubQueue, repoKey)
                  }
                }
              }

              if (trackPrevRepo) {
                const prevRepoKey = options.knownGrouping.prevRepoByName.get(name)
                if (prevRepoKey !== undefined) {
                  const nextRemaining = (remainingByPrevRepo.get(prevRepoKey) ?? 1) - 1
                  remainingByPrevRepo.set(prevRepoKey, nextRemaining)
                  if (nextRemaining === 0) {
                    yield* tryFlushRepoScopedDownloads(prevRepoKey)
                  }
                }
              }

              if (stage2Checked % 500 === 0) {
                yield* Console.log(
                  `[stage2] Hydrated ${stage2Checked}/${totalCount} packages (${stage2Failed} failed)`
                )
              }
            })
          )
        )

      if (options.matchedNewNames.length > 0) {
        yield* Effect.forEach(options.matchedNewNames, (name) => processHydrated(name, false), { concurrency: 5 })
      }
      newHydratedDone = true

      if (options.knownGrouping.ordered.length > 0) {
        yield* Effect.forEach(options.knownGrouping.ordered, (name) => processHydrated(name, true), { concurrency: 5 })
      }
      stage2Done = true

      yield* Queue.end(githubQueue)
      yield* Queue.end(unscopedDownloadQueue)
      yield* Fiber.join(githubFiber)

      const remainingScoped: Array<ScopedDownloadCandidate> = []
      for (const [repoKey, ghEntry] of ghMap) {
        if (enqueuedScopedRepos.has(repoKey)) continue
        enqueuedScopedRepos.add(repoKey)
        for (
          const item of selectScopedDownloadTargetsForRepo(
            repoKey,
            hydratedByRepo.get(repoKey) ?? [],
            ghEntry,
            options.nowMs,
            options.timeline
          )
        ) {
          remainingScoped.push(item)
        }
      }
      if (remainingScoped.length > 0) {
        yield* Queue.offerAll(
          scopedDownloadQueue,
          Array.map(Array.sort(remainingScoped, compareDownloadCandidate), (c) => c.name)
        )
      }
      yield* Queue.end(scopedDownloadQueue)

      yield* Fiber.join(unscopedFiber)
      yield* Fiber.join(scopedFiber)
    })
  )

  return { hydrated, excludedNames, failedNames, ghMap, downloads }
})

export const collectInventory = Effect.fn("collectInventory")(function*(options: {
  readonly previousDoc?: IndexDocument | null
  readonly previousReleases?: ReleasesDocument | null
  readonly onReport?: ((report: CollectionReport) => Effect.Effect<void>) | undefined
}) {
  const npm = yield* Npm
  const nowDt = yield* DateTime.now
  const nowMs = DateTime.toEpochMillis(nowDt)
  const nowIso = DateTime.formatIso(nowDt)
  const timeline = yield* npm.fetchEffectTimeline()
  yield* Console.log(
    `[timeline] effect latest v4=${timeline.latestV4}, v3=${timeline.latestV3}`
  )

  const prevByName = new Map<string, IndexedPackage>(
    Array.map(options.previousDoc?.packages ?? [], (p) => [p.name, p] as const)
  )
  const candidates = yield* npm.discoverPackageNames(Array.fromIterable(prevByName.keys()), {
    minPublishedAt: timeline.v4BetaStartDate
  })

  // Stage 1: polite /latest filter ONLY for newly discovered candidates (skip known packages
  // already in data/index.json since Stage 2 re-validates their full packument directly).
  const knownCandidates = Array.filter(candidates, (name) => prevByName.has(name))
  const newCandidates = Array.filter(candidates, (name) => !prevByName.has(name))
  yield* Console.log(
    `[stage1] Checking /latest manifests for ${newCandidates.length} new candidates (skipping ${knownCandidates.length} known packages -> Stage 2)...`
  )
  let stage1Checked = 0
  let stage1RateLimited = 0
  const stage1Results = yield* Effect.forEach(
    newCandidates,
    (name) =>
      checkCandidate(name, prevByName).pipe(
        Effect.tap((r) => {
          stage1Checked += 1
          if (r.status === 429) stage1RateLimited += 1
          return stage1Checked % 500 === 0
            ? Console.log(
              `[stage1] Checked ${stage1Checked}/${newCandidates.length} new candidates (${stage1RateLimited} HTTP 429)`
            )
            : Effect.void
        })
      ),
    { concurrency: 5 }
  )
  const matchedNewNames = Array.getSomes(Array.map(stage1Results, (r) => r.matched))
  if (stage1RateLimited > 0) {
    yield* Console.warn(`[stage1] ${stage1RateLimited}/${newCandidates.length} new candidates failed with HTTP 429`)
  }
  const matchedNames = [...knownCandidates, ...matchedNewNames]
  yield* Console.log(
    `[stage1] Kept ${matchedNewNames.length} new + ${knownCandidates.length} known = ${matchedNames.length} Effect packages`
  )

  const knownGrouping = groupKnownCandidatesByPrevRepo(knownCandidates, prevByName)
  const fallbackDownloads = new Map<string, number | null>(
    Array.map(options.previousDoc?.packages ?? [], (p) => [p.name, p.weeklyDownloads] as const)
  )

  const { downloads, excludedNames, failedNames, ghMap, hydrated } = yield* runPipelinedHydration({
    matchedNewNames,
    knownGrouping,
    fallbackDownloads,
    nowMs,
    nowIso,
    timeline
  })

  if (options.onReport !== undefined) {
    const stage1Deferred: Array<{ readonly name: string; readonly status: number }> = []
    const stage1Rejected: Array<string> = []
    for (const r of stage1Results) {
      if (Option.isSome(r.matched)) continue
      if (!r.ok && r.status !== 404) {
        stage1Deferred.push({ name: r.name, status: r.status })
      } else {
        stage1Rejected.push(r.name)
      }
    }
    yield* options.onReport({
      generatedAt: nowIso,
      counts: {
        discovered: candidates.length,
        knownSkippedStage1: knownCandidates.length,
        stage1Checked: newCandidates.length,
        stage1Matched: matchedNewNames.length,
        stage1Rejected: stage1Rejected.length,
        stage1Deferred: stage1Deferred.length,
        stage2Hydrated: hydrated.length,
        stage2NotEffect: excludedNames.size,
        stage2Failed: failedNames.length
      },
      stage1Deferred,
      stage1Rejected,
      stage2NotEffect: Array.sort(Array.fromIterable(excludedNames), Order.String),
      stage2Failed: Array.sort(failedNames, Order.String)
    })
  }

  // Build IndexedPackage records + intra-ecosystem dependents
  const v4GaMs = parseEpochMillis(timeline.v4GaDate)
  const prelim = Array.map(hydrated, (h) => {
    const ghEntry = h.githubRepo !== null ? ghMap.get(String.toLowerCase(h.githubRepo)) : undefined
    const primaryCommitAuthors = ghEntry !== undefined
      ? extractPrimaryCommitAuthors(ghEntry.commitAuthorLogins)
      : []
    const repoParts = h.githubRepo !== null ? String.split("/")(h.githubRepo) : []
    const owner = repoParts[0] !== undefined ? String.toLowerCase(repoParts[0]) : null
    const repoName = repoParts[1] !== undefined ? String.toLowerCase(repoParts[1]) : ""
    const authorKey = owner !== null
      ? `gh:${owner}`
      : h.npmCreator !== null
      ? `npm:${String.toLowerCase(h.npmCreator)}`
      : `pkg:${h.npm.name}`

    const rawScope = getScope(h.npm.name)
    const scope = rawScope !== null ? String.replace(/^@/, "")(rawScope) : null
    const repoOwnershipMismatch = isRepoOwnershipMismatch({
      hasGitHubMetrics: ghEntry !== undefined,
      stars: ghEntry?.metrics.stars ?? 0,
      scope,
      owner,
      repoName,
      hasProvenance: h.npm.hasProvenance,
      npmMaintainers: h.npmMaintainers
    })

    let githubMetrics: GitHubRepoMetrics | null = null
    if (ghEntry !== undefined && !repoOwnershipMismatch) {
      const excluded = new Set<string>(
        Array.filter(
          [
            owner ?? "",
            h.npmCreator !== null ? String.toLowerCase(h.npmCreator) : "",
            ...Array.map(h.npmMaintainers, String.toLowerCase),
            ...primaryCommitAuthors
          ],
          (s) => s.length > 0
        )
      )
      githubMetrics = {
        ...ghEntry.metrics,
        externalPrContributors: countExternalHumanContributors(ghEntry.extPrUserLogins, excluded),
        externalIssueAuthors: countExternalHumanContributors(ghEntry.extIssueUserLogins, excluded)
      }
    } else if (ghEntry === undefined && h.githubRepo !== null && !repoOwnershipMismatch) {
      const prevGh = prevByName.get(h.npm.name)?.github ?? null
      if (prevGh !== null && String.toLowerCase(prevGh.repo) === String.toLowerCase(h.githubRepo)) {
        githubMetrics = prevGh
      }
    }

    const identities = buildPackageIdentities({
      owner: repoOwnershipMismatch ? null : owner,
      scope: rawScope,
      npmCreator: h.npmCreator,
      npmMaintainers: h.npmMaintainers,
      primaryCommitAuthors: ghEntry !== undefined && !repoOwnershipMismatch ? primaryCommitAuthors : []
    })

    const vt = detectEffectTarget(h.effectRange, h.npm.latestPublishedAt, timeline)
    const ageDays = daysBetween(h.npm.createdAt, nowMs)
    const daysSincePublish = daysBetween(h.npm.latestPublishedAt, nowMs)
    const healthInfo = classifyHealth(h.npm.npmDeprecated, vt.target, daysSincePublish, githubMetrics)
    const createdMs = parseEpochMillis(h.npm.createdAt)
    const survivedV4Migration = createdMs !== null &&
      v4GaMs !== null &&
      createdMs < v4GaMs &&
      (vt.target === "v4" || vt.target === "v3+v4")

    const pkg: IndexedPackage = {
      name: h.npm.name,
      ...(h.npm.distTag !== "latest" ? { distTag: h.npm.distTag } : {}),
      latestVersion: h.npm.latestVersion,
      description: h.npm.description,
      keywords: h.npm.keywords,
      latestPublishedAt: h.npm.latestPublishedAt,
      createdAt: h.npm.createdAt,
      ageDays,
      daysSincePublish,
      versionCount: h.npm.versionCount,
      role: h.role,
      effectDepKind: h.effectDepKind,
      effectRange: h.effectRange,
      effectTarget: vt.target,
      satisfiesLatestV4: vt.satisfiesLatestV4,
      satisfiesLatestV3: vt.satisfiesLatestV3,
      effectMinorsBehindV4: vt.minorsBehindV4,
      health: healthInfo.health,
      healthReasons: healthInfo.reasons,
      npmDeprecated: h.npm.npmDeprecated,
      hasProvenance: h.npm.hasProvenance,
      weeklyDownloads: downloads.get(h.npm.name) ?? fallbackDownloads.get(h.npm.name) ?? null,
      releaseWeeksLast90d: h.npm.releaseWeeksLast90d,
      totalReleaseWeeks: h.npm.totalReleaseWeeks,
      releaseMonthsLast180d: h.npm.releaseMonthsLast180d,
      totalReleaseMonths: h.npm.totalReleaseMonths,
      survivedV4Migration,
      ecosystemDependents: 0,
      repoOwnershipMismatch,
      homepage: h.npm.homepage,
      repositoryUrl: h.npm.repositoryUrl,
      license: h.npm.license,
      authorKey,
      github: githubMetrics
    }
    return { pkg, allDepNames: h.npm.allDepNames, identities }
  })

  const dependentCounts = computeEcosystemDependents(
    Array.map(prelim, ({ allDepNames, identities, pkg }) => ({
      name: pkg.name,
      authorKey: pkg.authorKey,
      identities,
      allDepNames
    }))
  )

  const packages: Array<IndexedPackage> = Array.map(prelim, ({ pkg }) => ({
    ...pkg,
    ecosystemDependents: dependentCounts.get(pkg.name) ?? 0
  }))

  const freshNames = new Set(Array.map(packages, (p) => p.name))
  const matchedSet = new Set(matchedNames)
  const releasesByName = new Map(
    Array.map(hydrated, ({ npm: packument }) => [packument.name, packument.releases] as const)
  )
  const previousReleasesByName = options.previousReleases?.packages ?? {}
  for (const [name, prevPkg] of prevByName) {
    if (!freshNames.has(name) && !excludedNames.has(name) && matchedSet.has(name)) {
      packages.push(prevPkg)
      const cached = Record.get(previousReleasesByName, name)
      if (Option.isSome(cached)) releasesByName.set(name, cached.value)
    }
  }

  return {
    index: {
      generatedAt: nowIso,
      effectContext: {
        latestV4: timeline.latestV4,
        latestV3: timeline.latestV3,
        v4GaDate: timeline.v4GaDate
      },
      packages: Array.sort(packages, compareIndexedPackage)
    } satisfies IndexDocument,
    releases: {
      generatedAt: nowIso,
      packages: Record.fromEntries(Array.sortWith(Array.fromIterable(releasesByName), ([name]) => name, Order.String))
    } satisfies ReleasesDocument
  }
})
