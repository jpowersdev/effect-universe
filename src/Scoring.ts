import { Array, Number, Option, Order, String } from "effect"
import type { EffectTarget, HealthStatus } from "./Analysis.ts"
import type { IndexedPackage } from "./Indexer.ts"

export interface ScoredRepository {
  readonly repoKey: string
  readonly repoFull: string
  readonly url: string
  readonly docsUrl: string | null
  readonly githubDescription: string
  readonly flagship: IndexedPackage
  readonly packages: ReadonlyArray<IndexedPackage>
  readonly score: number
  readonly target: EffectTarget
  readonly health: HealthStatus
  readonly stars: number
  readonly downloads: number | null
}

export const DEFAULT_INCLUSION_CUTOFF = 6.0
export const DEFAULT_RETENTION_HYSTERESIS = 0.5

const NON_DOCS_HOSTS = new Set([
  "github.com",
  "npmjs.com",
  "gitlab.com",
  "bitbucket.org",
  "x.com",
  "twitter.com",
  "bsky.app",
  "discord.gg",
  "discord.com",
  "youtube.com",
  "youtu.be",
  "linkedin.com",
  "t.me"
])

export function extractDedicatedSiteUrl(hp: string | null | undefined): string | null {
  if (hp === null || hp === undefined || hp.length === 0) return null
  try {
    const u = new URL(hp)
    if (u.protocol !== "https:") return null
    const host = String.replace(/^www\./, "")(String.toLowerCase(u.hostname))
    if (NON_DOCS_HOSTS.has(host)) return null
    return hp
  } catch {
    return null
  }
}

/**
 * Pure per-package quality score used for repository inclusion & cutoff gating.
 * Deliberately excludes Author Prior so every repository earns inclusion on its own merits:
 *   Adoption + Commitment (max(Maturity, Cadence) + 0.20*min) * healthMultiplier + Polish + Penalties
 */
export function computePackageScore(pkg: IndexedPackage): number {
  // 1. Adoption (external community pull)
  const stars = pkg.github?.stars ?? 0
  const starPts = Math.log10(stars + 1) * 1.4
  const baseDlWeight = pkg.effectDepKind === "peer_optional" ? 0.15 : 0.75
  const dlWeight = stars === 0 ? baseDlWeight * 0.5 : baseDlWeight
  const dlPts = pkg.weeklyDownloads !== null
    ? Math.log10(pkg.weeklyDownloads + 1) * dlWeight
    : stars === 0
    ? 0.7
    : 1.4
  const forks = pkg.github?.forks ?? 0
  const forksPts = forks >= 2 ? Math.min(0.8, Math.log10(forks + 1) * 0.5) : 0
  const extPr = pkg.github?.externalPrContributors ?? 0
  const extIss = pkg.github?.externalIssueAuthors ?? 0
  const extCommunityPts = extPr > 0 || extIss > 0
    ? Math.min(0.75, Math.log10(extPr * 1.5 + extIss + 1) * 0.65)
    : 0
  const ecoDepsPts = pkg.ecosystemDependents > 0
    ? Math.min(1.0, Math.log10(pkg.ecosystemDependents + 1) * 0.85)
    : 0
  const adoption = starPts + dlPts + forksPts + extCommunityPts + ecoDepsPts

  // 2. Commitment = (max(Maturity, Cadence) + 0.20 * min) * healthMultiplier
  const npmSpanDays = Math.max(0, pkg.ageDays - pkg.daysSincePublish)
  const ghSpanDays = pkg.github?.repoAgeDays !== undefined
    ? Math.max(0, pkg.github.repoAgeDays - pkg.github.daysSincePush)
    : 0
  const activeSpanDays = Math.max(npmSpanDays, ghSpanDays)
  const activeSpanPts = Math.min(1.8, activeSpanDays / 200)
  const multiMonthV4 = !pkg.survivedV4Migration &&
    (pkg.totalReleaseMonths ?? 0) >= 3 &&
    pkg.satisfiesLatestV4
  const upgradeSurvivalPts = pkg.survivedV4Migration
    ? 0.7
    : multiMonthV4
    ? 0.35
    : 0
  const maturity = activeSpanPts + upgradeSurvivalPts

  const rel90 = pkg.releaseWeeksLast90d
  const relTot = pkg.totalReleaseWeeks
  const relMo180 = pkg.releaseMonthsLast180d
  const releaseCadencePts = rel90 !== null
    ? Math.min(
      1.3,
      Math.log10(rel90 + 1) * 0.85 +
        (relMo180 !== null
          ? Math.min(0.45, relMo180 * 0.08)
          : Math.min(0.3, (relTot ?? 0) / 40))
    )
    : npmSpanDays >= 7 && pkg.versionCount >= 3
    ? Math.min(
      1.3,
      Math.log10(Number.clamp({ minimum: 1, maximum: Math.max(1, pkg.versionCount) })(npmSpanDays / 2)) * 0.8
    )
    : 0

  const c90 = pkg.github?.commitsLast90d ?? 0
  const w90 = pkg.github?.activeWeeksLast90d ?? 0
  const hasMultiWeek = (rel90 !== null && rel90 >= 2) || w90 >= 2 || npmSpanDays >= 14
  const commitPts = c90 > 0 && hasMultiWeek ? Math.min(0.95, Math.log10(c90 + 1) * 0.3) : 0
  const freshnessPts = pkg.satisfiesLatestV4 && pkg.effectMinorsBehindV4 === 0 ? 0.25 : 0
  const cadence = releaseCadencePts + commitPts + freshnessPts

  const healthMultiplier = pkg.health === "active"
    ? 1.0
    : pkg.health === "stale"
    ? 0.75
    : pkg.health === "abandoned"
    ? 0.25
    : 0.1
  const commitment = (Math.max(maturity, cadence) + 0.2 * Math.min(maturity, cadence)) *
    healthMultiplier

  // 3. Polish (author-controlled craft: peerDep, dedicated docs site, npm SLSA provenance)
  const cleanPeer = pkg.effectDepKind === "peer" ||
    pkg.effectDepKind === "peer_optional" ||
    pkg.effectDepKind === "scoped_effect_peer_only"
  const siteUrl = extractDedicatedSiteUrl(pkg.homepage) ??
    extractDedicatedSiteUrl(pkg.github?.homepageUrl)
  const polish = (cleanPeer ? 0.3 : 0) +
    (siteUrl !== null ? 0.6 : 0) +
    (pkg.hasProvenance === true ? 0.4 : 0)

  // 4. Penalties
  const penalties = (pkg.repoOwnershipMismatch ? -3 : 0) +
    (pkg.health === "abandoned" ? -1.5 : pkg.health === "deprecated" ? -3.0 : 0)

  return adoption + commitment + polish + penalties
}

interface ScoredPkgEntry {
  readonly pkg: IndexedPackage
  readonly score: number
}

const compareScoredPkg: Order.Order<ScoredPkgEntry> = (a, b) => {
  const aAct = a.pkg.health === "active" ? 1 : 0
  const bAct = b.pkg.health === "active" ? 1 : 0
  if (aAct !== bAct) return bAct > aAct ? 1 : -1
  const aV4 = a.pkg.effectTarget === "v4" || a.pkg.effectTarget === "v3+v4" ? 1 : 0
  const bV4 = b.pkg.effectTarget === "v4" || b.pkg.effectTarget === "v3+v4" ? 1 : 0
  if (aV4 !== bV4) return bV4 > aV4 ? 1 : -1
  return b.score > a.score ? 1 : b.score < a.score ? -1 : 0
}

const compareScoredRepo: Order.Order<ScoredRepository> = (a, b) => b.score > a.score ? 1 : b.score < a.score ? -1 : 0

/**
 * Roll up packages into 1 entry per GitHub repository (monorepos collapse into a single row),
 * scored by each repository's flagship package (`max(packageScore)`).
 */
export function rollupRepositories(
  packages: ReadonlyArray<IndexedPackage>
): ReadonlyArray<ScoredRepository> {
  const byRepo = new Map<string, Array<ScoredPkgEntry>>()

  for (const pkg of packages) {
    const repo = pkg.github?.repo
    if (repo === undefined || repo.length === 0) continue
    const key = String.toLowerCase(repo)
    const list = byRepo.get(key) ?? []
    list.push({ pkg, score: computePackageScore(pkg) })
    byRepo.set(key, list)
  }

  const repos: Array<ScoredRepository> = []
  for (const [repoKey, rawList] of byRepo) {
    const sortedList = Array.sort(rawList, compareScoredPkg)
    const bestOpt = Array.head(sortedList)
    if (Option.isNone(bestOpt)) continue
    const best = bestOpt.value
    const gh = best.pkg.github
    if (gh === null) continue

    const docsUrl = Option.getOrNull(
      Array.findFirst(sortedList, (x) =>
        Option.fromNullishOr(
          extractDedicatedSiteUrl(x.pkg.homepage) ??
            extractDedicatedSiteUrl(x.pkg.github?.homepageUrl)
        ))
    )

    repos.push({
      repoKey,
      repoFull: gh.repo,
      url: `https://github.com/${gh.repo}`,
      docsUrl,
      githubDescription: String.trim(gh.description ?? ""),
      flagship: best.pkg,
      packages: Array.map(sortedList, (x) => x.pkg),
      score: best.score,
      target: best.pkg.effectTarget,
      health: best.pkg.health,
      stars: gh.stars,
      downloads: best.pkg.weeklyDownloads
    })
  }

  return Array.sort(repos, compareScoredRepo)
}

export interface CuratedSelectionOptions {
  readonly previouslyCuratedRepoKeys?: ReadonlySet<string> | undefined
  readonly hysteresis?: number | undefined
}

export function selectCuratedRepositories(
  repos: ReadonlyArray<ScoredRepository>,
  cutoff = DEFAULT_INCLUSION_CUTOFF,
  options?: CuratedSelectionOptions
): ReadonlyArray<ScoredRepository> {
  const hysteresis = options?.hysteresis ?? DEFAULT_RETENTION_HYSTERESIS
  const retentionCutoff = Math.max(0, cutoff - hysteresis)
  const previouslyCurated = options?.previouslyCuratedRepoKeys
  return Array.filter(repos, (r) => {
    if (r.health !== "active" || r.target === "v3") return false
    const threshold = previouslyCurated?.has(r.repoKey) === true ? retentionCutoff : cutoff
    return r.score >= threshold
  })
}
