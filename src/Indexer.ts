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
  resolveFirstHumanPublisher
} from "./Analysis.ts"
import { extractGitHubRepo, GitHub, type GitHubRepoMetrics, GitHubRepoMetricsSchema } from "./GitHub.ts"
import { Npm, type NpmPackumentSummary } from "./Npm.ts"

export const IndexedPackageSchema = Schema.Struct({
  name: Schema.String,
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

const checkCandidate = Effect.fn("Indexer.checkCandidate")(function*(
  name: string,
  prevByName: ReadonlyMap<string, IndexedPackage>
): Effect.fn.Return<Option.Option<string>, never, Npm> {
  const npm = yield* Npm
  const res = yield* npm.fetchLatestManifest(name)
  if (Option.isNone(res.doc)) {
    return !res.ok && res.status !== 404 && prevByName.has(name)
      ? Option.some(name)
      : Option.none()
  }
  const { role } = classifyDepAndRole(res.doc.value)
  return role === "built_for_effect" || role === "effect_tooling"
    ? Option.some(name)
    : Option.none()
})

const hydratePackage = Effect.fn("Indexer.hydratePackage")(function*(
  name: string,
  nowMs: number,
  nowIso: string
): Effect.fn.Return<Option.Option<AnalyzedPackage>, never, Npm> {
  const npm = yield* Npm
  const pkgOpt = yield* npm.fetchPackument(name, nowMs, nowIso)
  if (Option.isNone(pkgOpt)) return Option.none()
  const packument = pkgOpt.value
  const { effectDepKind, effectRange, role } = classifyDepAndRole(packument.latestDoc)
  if (role !== "built_for_effect" && role !== "effect_tooling") return Option.none()

  return Option.some({
    npm: packument,
    role,
    effectDepKind,
    effectRange,
    githubRepo: extractGitHubRepo(packument.repositoryUrl, packument.homepage),
    npmCreator: resolveFirstHumanPublisher(packument.earlyPublishers),
    npmMaintainers: filterHumanLogins(packument.rawMaintainers)
  })
})

const compareIndexedPackage: Order.Order<IndexedPackage> = Order.mapInput(
  Order.String,
  (pkg) => pkg.name
)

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
  const candidates = yield* npm.discoverPackageNames(Array.fromIterable(prevByName.keys()))

  // Stage 1: fast /latest filter (with 404 fallback to abbreviated packument for beta-only packages)
  yield* Console.log(`[stage1] Checking /latest manifests for ${candidates.length} candidates...`)
  const matchedOpts = yield* Effect.forEach(
    candidates,
    (name) => checkCandidate(name, prevByName),
    { concurrency: 14 }
  )
  const matchedNames = Array.getSomes(matchedOpts)
  yield* Console.log(`[stage1] Kept ${matchedNames.length} Effect libraries/tooling packages`)

  // Stage 2: polite full packument fetch (doc.time cadence + SLSA provenance + metadata)
  yield* Console.log(`[stage2] Hydrating full packuments for ${matchedNames.length} packages...`)
  const hydratedOpts = yield* Effect.forEach(
    matchedNames,
    (name) => hydratePackage(name, nowMs, nowIso),
    { concurrency: 5 }
  )
  const hydrated = Array.getSomes(hydratedOpts)

  // Stage 3: Weekly downloads (bulk for unscoped, polite for scoped)
  const fallbackDownloads = new Map<string, number | null>(
    Array.map(options.previousDoc?.packages ?? [], (p) => [p.name, p.weeklyDownloads] as const)
  )
  const downloads = yield* npm.fetchWeeklyDownloads(
    Array.map(hydrated, (h) => h.npm.name),
    fallbackDownloads
  )

  // Stage 4: Batched GitHub GraphQL (metadata, 90d commits, external human PR/issues)
  const uniqueRepos = Array.dedupe(
    Array.filterMap(
      hydrated,
      (h) => h.githubRepo !== null ? Result.succeed(String.toLowerCase(h.githubRepo)) : Result.failVoid
    )
  )
  const ghMap = yield* github.fetchRepositories(uniqueRepos, nowMs, nowIso)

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
      weeklyDownloads: downloads.get(h.npm.name) ?? null,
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
    if (!freshNames.has(name) && matchedSet.has(name)) {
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
