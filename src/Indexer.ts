import { Array, Console, DateTime, Effect, Option, Order, Result, Schema, String } from "effect"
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
import { extractGitHubRepo, GitHub, type GitHubRepoMetrics, GitHubRepoMetricsSchema } from "./GitHub.ts"
import { type EffectTimeline, Npm, type NpmPackumentSummary } from "./Npm.ts"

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

interface AnalyzedPackage {
  readonly npm: NpmPackumentSummary
  readonly role: PackageRole
  readonly effectDepKind: EffectDepKind
  readonly effectRange: string | null
  readonly githubRepo: string | null
  readonly npmCreator: string | null
  readonly npmMaintainers: ReadonlyArray<string>
}

interface CandidateCheckResult {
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
    return { matched, status: res.status, ok: res.ok }
  }
  const { role } = classifyDepAndRole(res.doc.value)
  const matched = role === "built_for_effect" || role === "effect_tooling"
    ? Option.some(name)
    : Option.none()
  return { matched, status: res.status, ok: res.ok }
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
export const collectIndexDocument = Effect.fn("collectIndexDocument")(function*(options: {
  readonly previousDoc?: IndexDocument | null
}) {
  const npm = yield* Npm
  const github = yield* GitHub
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
    { concurrency: 4 }
  )
  const matchedNewNames = Array.getSomes(Array.map(stage1Results, (r) => r.matched))
  if (stage1RateLimited > 0) {
    yield* Console.warn(`[stage1] ${stage1RateLimited}/${newCandidates.length} new candidates failed with HTTP 429`)
  }
  const matchedNames = [...knownCandidates, ...matchedNewNames]
  yield* Console.log(
    `[stage1] Kept ${matchedNewNames.length} new + ${knownCandidates.length} known = ${matchedNames.length} Effect packages`
  )

  // Stage 2: polite full packument fetch (doc.time cadence + SLSA provenance + metadata)
  yield* Console.log(`[stage2] Hydrating full packuments for ${matchedNames.length} packages...`)
  let stage2Checked = 0
  let stage2Failed = 0
  const hydrateOutcomes = yield* Effect.forEach(
    matchedNames,
    (name) =>
      hydratePackage(name, nowMs, nowIso, timeline).pipe(
        Effect.tap((outcome) => {
          stage2Checked += 1
          if (outcome.kind === "failed") stage2Failed += 1
          return stage2Checked % 500 === 0
            ? Console.log(
              `[stage2] Hydrated ${stage2Checked}/${matchedNames.length} packages (${stage2Failed} failed)`
            )
            : Effect.void
        })
      ),
    { concurrency: 4 }
  )
  const hydrated = Array.filterMap(
    hydrateOutcomes,
    (outcome) => outcome.kind === "ok" ? Result.succeed(outcome.pkg) : Result.failVoid
  )
  const excludedNames = new Set(
    Array.filterMap(
      hydrateOutcomes,
      (outcome) => outcome.kind === "not_effect" ? Result.succeed(outcome.name) : Result.failVoid
    )
  )

  // Stage 3: Batched GitHub GraphQL (metadata, 90d commits, external human PR/issues)
  const uniqueRepos = Array.dedupe(
    Array.filterMap(
      hydrated,
      (h) => h.githubRepo !== null ? Result.succeed(String.toLowerCase(h.githubRepo)) : Result.failVoid
    )
  )
  const ghMap = yield* github.fetchRepositories(uniqueRepos, nowMs, nowIso)

  // Stage 4: Weekly downloads (all unscoped via bulk endpoint; scoped capped to top
  // representative packages per active non-archived GitHub repo, sorted by stars desc)
  const fallbackDownloads = new Map<string, number | null>(
    Array.map(options.previousDoc?.packages ?? [], (p) => [p.name, p.weeklyDownloads] as const)
  )
  const unscopedDownloadTargets = Array.filterMap(
    hydrated,
    (h) => !String.startsWith("@")(h.npm.name) ? Result.succeed(h.npm.name) : Result.failVoid
  )
  const scopedByRepo = new Map<string, Array<ScopedDownloadCandidate>>()
  for (const h of hydrated) {
    if (!String.startsWith("@")(h.npm.name)) continue
    if (h.npm.npmDeprecated || h.githubRepo === null) continue
    const repoKey = String.toLowerCase(h.githubRepo)
    const ghEntry = ghMap.get(repoKey)
    if (ghEntry === undefined || ghEntry.metrics.archived) continue
    const vt = detectEffectTarget(h.effectRange, h.npm.latestPublishedAt, timeline)
    const eligibleTarget = vt.target === "v4" ||
      vt.target === "v3+v4" ||
      h.role === "effect_tooling" ||
      vt.target === "unknown"
    if (!eligibleTarget) continue
    const daysSincePublish = daysBetween(h.npm.latestPublishedAt, nowMs)
    const healthInfo = classifyHealth(h.npm.npmDeprecated, vt.target, daysSincePublish, ghEntry.metrics)
    if (healthInfo.health !== "active") continue
    const list = scopedByRepo.get(repoKey) ?? []
    list.push({
      name: h.npm.name,
      repoKey,
      stars: ghEntry.metrics.stars,
      releaseWeeksLast90d: h.npm.releaseWeeksLast90d,
      versionCount: h.npm.versionCount
    })
    scopedByRepo.set(repoKey, list)
  }
  const scopedDownloadCandidates: Array<ScopedDownloadCandidate> = []
  for (const list of scopedByRepo.values()) {
    const sorted = Array.sort(list, compareScopedWithinRepo)
    const first = Option.getOrUndefined(Array.head(sorted))
    const cap = first !== undefined && first.stars > 0 ? 2 : 1
    for (const item of Array.take(sorted, cap)) {
      scopedDownloadCandidates.push(item)
    }
  }
  const sortedScopedDownloadTargets = Array.map(
    Array.sort(scopedDownloadCandidates, compareDownloadCandidate),
    (c) => c.name
  )
  const downloads = yield* npm.fetchWeeklyDownloads(
    [...unscopedDownloadTargets, ...sortedScopedDownloadTargets],
    fallbackDownloads
  )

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
  for (const [name, prevPkg] of prevByName) {
    if (!freshNames.has(name) && !excludedNames.has(name) && matchedSet.has(name)) {
      packages.push(prevPkg)
    }
  }

  return {
    generatedAt: nowIso,
    effectContext: {
      latestV4: timeline.latestV4,
      latestV3: timeline.latestV3,
      v4GaDate: timeline.v4GaDate
    },
    packages: Array.sort(packages, compareIndexedPackage)
  } satisfies IndexDocument
})
