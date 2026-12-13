import { Array, DateTime, Option, Predicate, Record, Schema, String } from "effect"
import semver from "semver"
import type { GitHubRepoMetrics } from "./GitHub.ts"
import type { EffectTimeline, NpmVersionDoc, PackumentSelectionInput, SelectedPackumentVersion } from "./Npm.ts"

export const EffectTargetSchema = Schema.Literals([
  "v4",
  "v4-beta",
  "v3+v4",
  "v3",
  "v2",
  "unknown"
])
export type EffectTarget = typeof EffectTargetSchema.Type

export const HealthStatusSchema = Schema.Literals([
  "active",
  "stale",
  "abandoned",
  "deprecated"
])
export type HealthStatus = typeof HealthStatusSchema.Type

export const EffectDepKindSchema = Schema.Literals([
  "peer",
  "peer_optional",
  "dependency",
  "scoped_effect_peer_only",
  "scoped_effect_dep_only",
  "none"
])
export type EffectDepKind = typeof EffectDepKindSchema.Type

export const PackageRoleSchema = Schema.Literals([
  "built_for_effect",
  "effect_tooling",
  "built_with_effect",
  "official_core",
  "noise"
])
export type PackageRole = typeof PackageRoleSchema.Type

const MS_PER_DAY = 86_400_000
const PRIMARY_AUTHOR_MIN_SHARE = 0.35

const KNOWN_BOT_LOGIN_RE =
  /(?:\[bot\]|-bot|_bot|^dependabot|^renovate|^github-actions|^changeset-bot|^changesets|^codecov|^snyk-bot|^allcontributors|^greenkeeper|^mergify|^coderabbit|^copilot|^devin-ai|^claude|^cursor-bot|^vercel|^netlify|^imgbot|^pre-commit-ci|^semantic-release-bot|^release-please)/i

export function isBotLogin(login: string): boolean {
  return KNOWN_BOT_LOGIN_RE.test(login)
}

export function parseEpochMillis(isoDate: string): number | null {
  return Option.match(DateTime.make(isoDate), {
    onNone: () => null,
    onSome: (dt) => DateTime.toEpochMillis(dt)
  })
}

export function daysBetween(isoDate: string, nowMs: number): number {
  const t = parseEpochMillis(isoDate)
  if (t === null) return 9999
  return Math.max(0, Math.floor((nowMs - t) / MS_PER_DAY))
}

export function getScope(pkgName: string): string | null {
  if (!String.startsWith("@")(pkgName)) return null
  const first = Array.head(String.split("/")(pkgName))
  return Option.match(first, {
    onNone: () => null,
    onSome: (s) => String.toLowerCase(s)
  })
}

export function resolveFirstHumanPublisher(
  earlyPublishers: ReadonlyArray<string>
): string | null {
  for (const publisher of earlyPublishers) {
    const clean = String.trim(publisher)
    if (clean.length > 0 && !isBotLogin(clean)) {
      return clean
    }
  }
  return null
}

export function filterHumanLogins(logins: ReadonlyArray<string>): Array<string> {
  return Array.filter(logins, (login) => {
    const clean = String.trim(login)
    return clean.length > 0 && !isBotLogin(clean)
  })
}

export function countExternalHumanContributors(
  logins: ReadonlyArray<string>,
  excluded: ReadonlySet<string>
): number {
  return Array.filter(logins, (u) => !isBotLogin(u) && !excluded.has(u)).length
}

function hasNonEmptyBin(bin: unknown): boolean {
  if (typeof bin === "string") return bin.length > 0
  if (Predicate.isObject(bin)) {
    return Record.keys(bin).length > 0
  }
  return false
}

export function classifyDepAndRole(doc: NpmVersionDoc): {
  readonly role: PackageRole
  readonly effectDepKind: EffectDepKind
  readonly effectRange: string | null
} {
  const name = doc.name ?? ""
  if (name === "effect" || String.startsWith("@effect/")(name)) {
    return { role: "official_core", effectDepKind: "none", effectRange: null }
  }

  const peers = doc.peerDependencies ?? {}
  const peerMeta = doc.peerDependenciesMeta ?? {}
  const deps = doc.dependencies ?? {}
  const optDeps = doc.optionalDependencies ?? {}
  const keywords = Array.map(doc.keywords ?? [], (k) => String.toLowerCase(globalThis.String(k)))
  const desc = String.toLowerCase(doc.description ?? "")
  const hasBin = hasNonEmptyBin(doc.bin)
  const hasEntry = doc.exports !== undefined ||
    (doc.main !== undefined && doc.main !== null && doc.main.length > 0) ||
    (doc.module !== undefined && doc.module !== null && doc.module.length > 0)

  const scopedPeers = Array.filter(Record.toEntries(peers), ([k]) => String.startsWith("@effect/")(k))
  const scopedDeps = Array.filter(Record.toEntries(deps), ([k]) => String.startsWith("@effect/")(k))

  let effectDepKind: EffectDepKind = "none"
  let effectRange: string | null = null

  const peerEffect = peers.effect
  const depEffect = deps.effect
  const optEffect = optDeps.effect

  if (peerEffect !== undefined) {
    effectRange = peerEffect
    effectDepKind = peerMeta.effect?.optional === true ? "peer_optional" : "peer"
  } else if (depEffect !== undefined) {
    effectRange = depEffect
    effectDepKind = "dependency"
  } else if (optEffect !== undefined) {
    effectRange = optEffect
    effectDepKind = "peer_optional"
  } else if (scopedPeers.length > 0) {
    effectDepKind = "scoped_effect_peer_only"
  } else if (scopedDeps.length > 0) {
    effectDepKind = "scoped_effect_dep_only"
  }

  const isTooling =
    /(?:eslint|oxlint|biome|ts-plugin|language-service|codemod|prisma-generator|openapi|vite-plugin).*effect|effect.*(?:eslint|oxlint|biome|linter|analyzer|codemod|generator|plugin)/i
      .test(`${name} ${desc}`)

  const isReactUseEffectTooling = !Array.contains(keywords, "effect-ts") &&
    /\buseeffect\b|\breact\b.*\b(?:you-might-not-need-an-effect|no-effect|effects?)\b/i.test(`${name} ${desc}`)

  if (effectDepKind === "none") {
    if (
      isTooling &&
      !isReactUseEffectTooling &&
      (Array.contains(keywords, "effect") || Array.contains(keywords, "effect-ts") || /\beffect\b/i.test(name))
    ) {
      return { role: "effect_tooling", effectDepKind, effectRange }
    }
    return { role: "noise", effectDepKind, effectRange }
  }

  if (
    effectDepKind === "peer" ||
    effectDepKind === "peer_optional" ||
    effectDepKind === "scoped_effect_peer_only"
  ) {
    return { role: isTooling ? "effect_tooling" : "built_for_effect", effectDepKind, effectRange }
  }

  const usesEffectCli = deps["@effect/cli"] !== undefined
  const namesEffect = /\beffect\b|effect-|-effect/i.test(name) ||
    Array.contains(keywords, "effect-ts") ||
    /\bfor effect\b|\beffect-ts\b|\bwith effect\b/i.test(desc)

  if (usesEffectCli && hasBin && !hasEntry) {
    return { role: "built_with_effect", effectDepKind, effectRange }
  }
  if (isTooling) {
    return { role: "effect_tooling", effectDepKind, effectRange }
  }
  if (hasEntry && namesEffect) {
    return { role: "built_for_effect", effectDepKind, effectRange }
  }
  return { role: "built_with_effect", effectDepKind, effectRange }
}

export function detectEffectTarget(
  effectRange: string | null,
  publishedAt: string,
  timeline: EffectTimeline
): {
  readonly target: EffectTarget
  readonly satisfiesLatestV4: boolean
  readonly satisfiesLatestV3: boolean
  readonly minorsBehindV4: number
} {
  if (effectRange === null) {
    return {
      target: "unknown",
      satisfiesLatestV4: false,
      satisfiesLatestV3: false,
      minorsBehindV4: 0
    }
  }

  const valid = semver.validRange(String.trim(effectRange))
  if (valid === null) {
    return {
      target: "unknown",
      satisfiesLatestV4: false,
      satisfiesLatestV3: false,
      minorsBehindV4: 0
    }
  }

  const pubMs = parseEpochMillis(publishedAt)
  const v4GaMs = parseEpochMillis(timeline.v4GaDate) ?? 0
  const v4BetaMs = parseEpochMillis(timeline.v4BetaStartDate) ?? 0
  const v3GaMs = parseEpochMillis(timeline.v3GaDate) ?? 0

  const satisfiesLatestV3 = semver.satisfies(timeline.latestV3, valid)

  const hitsV4 = semver.intersects(valid, ">=4.0.0 <5.0.0-0")
  const hitsV3 = semver.intersects(valid, ">=3.0.0 <4.0.0-0")
  const hitsV4Pre = semver.intersects(valid, ">=4.0.0-alpha.0 <4.0.0", { includePrerelease: true })
  const hitsV2 = semver.intersects(valid, ">=2.0.0-0 <3.0.0-0", { includePrerelease: true })
  const isStrictV4GaRange = hitsV4 && !hitsV4Pre && !hitsV3

  let target: EffectTarget = "unknown"
  if (hitsV4 && hitsV3 && pubMs !== null && pubMs >= v4GaMs) {
    target = "v3+v4"
  } else if (
    hitsV4 &&
    (pubMs === null || pubMs >= v4GaMs || (isStrictV4GaRange && pubMs >= v4BetaMs))
  ) {
    target = "v4"
  } else if (!hitsV3 && (hitsV4 || hitsV4Pre) && (pubMs === null || pubMs >= v4BetaMs)) {
    target = "v4-beta"
  } else if (hitsV3 && (pubMs === null || pubMs >= v3GaMs - 60 * MS_PER_DAY)) {
    target = "v3"
  } else if (hitsV2) {
    target = "v2"
  } else if (hitsV4 && pubMs !== null && pubMs < v4GaMs) {
    target = "v3"
  }

  const satisfiesLatestV4 = (target === "v4" || target === "v3+v4") &&
    semver.satisfies(timeline.latestV4, valid)

  let minorsBehindV4 = 0
  if ((target === "v4" || target === "v3+v4") && !satisfiesLatestV4) {
    const latestParsed = semver.parse(timeline.latestV4)
    const maxMin = Array.reduce(timeline.v4Minors, -1, (acc, m, i) => {
      const probe = `${m.minor}.0`
      return semver.satisfies(probe, valid) ? i : acc
    })
    minorsBehindV4 = maxMin >= 0
      ? Math.max(0, timeline.v4Minors.length - 1 - maxMin)
      : latestParsed?.minor ?? 1
  }

  return { target, satisfiesLatestV4, satisfiesLatestV3, minorsBehindV4 }
}

const PROMOTABLE_DIST_TAGS: ReadonlyArray<string> = ["v4", "rc", "beta", "next", "alpha"]
const ACTIVE_DIST_TAG_WINDOW_DAYS = 180

function isVersionDeprecated(doc: NpmVersionDoc): boolean {
  return typeof doc.deprecated === "string"
    ? doc.deprecated.length > 0
    : doc.deprecated === true
}

/**
 * Select which version of an npm packument to index.
 * Prefers `latest` whenever it is non-deprecated and already targets Effect v4 GA.
 * Otherwise inspects release-channel dist-tags (`v4`, `rc`, `beta`, `next`, `alpha`)
 * and promotes the most recently published non-deprecated tag that is newer than `latest`,
 * published within the active window, and genuinely targets Effect v4 GA.
 */
export function selectPackumentVersion(
  input: PackumentSelectionInput,
  timeline: EffectTimeline,
  nowMs: number
): Option.Option<SelectedPackumentVersion> {
  const { distTags, time, versions } = input

  let base: SelectedPackumentVersion | null = null
  if (distTags.latest !== undefined && versions[distTags.latest] !== undefined) {
    base = { distTag: "latest", version: distTags.latest }
  } else if (distTags.beta !== undefined && versions[distTags.beta] !== undefined) {
    base = { distTag: "beta", version: distTags.beta }
  } else if (distTags.next !== undefined && versions[distTags.next] !== undefined) {
    base = { distTag: "next", version: distTags.next }
  } else {
    const lastVer = Option.getOrUndefined(Array.last(Record.keys(versions)))
    if (lastVer !== undefined && versions[lastVer] !== undefined) {
      base = { distTag: "latest", version: lastVer }
    }
  }

  if (base === null) return Option.none()
  const baseDoc = versions[base.version]
  if (baseDoc === undefined) return Option.none()

  const baseDeprecated = isVersionDeprecated(baseDoc)
  const basePubIso = time[base.version] ?? time.modified ?? time.created ?? ""
  const baseClass = classifyDepAndRole(baseDoc)
  const baseTarget = detectEffectTarget(baseClass.effectRange, basePubIso, timeline)

  if (!baseDeprecated && (baseTarget.target === "v4" || baseTarget.target === "v3+v4")) {
    return Option.some(base)
  }

  const basePubMs = parseEpochMillis(basePubIso)
  const activeCutoffMs = nowMs - ACTIVE_DIST_TAG_WINDOW_DAYS * MS_PER_DAY
  let best: { readonly distTag: string; readonly version: string; readonly pubMs: number } | null = null

  for (const tag of PROMOTABLE_DIST_TAGS) {
    const ver = distTags[tag]
    if (ver === undefined || ver === base.version) continue
    const doc = versions[ver]
    if (doc === undefined || isVersionDeprecated(doc)) continue

    const pubIso = time[ver]
    if (pubIso === undefined) continue
    const pubMs = parseEpochMillis(pubIso)
    if (pubMs === null || pubMs < activeCutoffMs) continue

    if (base.distTag === "latest" && !baseDeprecated && basePubMs !== null && pubMs <= basePubMs) {
      continue
    }

    const cls = classifyDepAndRole(doc)
    if (cls.role !== "built_for_effect" && cls.role !== "effect_tooling") continue
    const vt = detectEffectTarget(cls.effectRange, pubIso, timeline)
    if (vt.target !== "v4" && vt.target !== "v3+v4") continue

    if (best === null || pubMs > best.pubMs) {
      best = { distTag: tag, version: ver, pubMs }
    }
  }

  return best !== null
    ? Option.some({ distTag: best.distTag, version: best.version })
    : Option.some(base)
}

export function classifyHealth(
  deprecated: boolean,
  target: EffectTarget,
  daysSincePublish: number,
  gh: GitHubRepoMetrics | null
): { readonly health: HealthStatus; readonly reasons: ReadonlyArray<string> } {
  if (deprecated) {
    return { health: "deprecated", reasons: ["npm_deprecated"] }
  }
  if (gh !== null && gh.archived) {
    return { health: "abandoned", reasons: ["github_archived"] }
  }
  if (target === "v2") {
    return { health: "abandoned", reasons: ["targets_eol_effect_v2"] }
  }

  const effectiveDays = gh !== null ? Math.min(daysSincePublish, gh.daysSincePush) : daysSincePublish

  if (target === "v4-beta") {
    if (effectiveDays > 180) {
      return { health: "abandoned", reasons: ["stuck_on_v4_beta_over_180d"] }
    }
    return { health: "stale", reasons: ["stuck_on_v4_beta"] }
  }

  if (effectiveDays <= 180) {
    return { health: "active", reasons: [`recent_activity_${effectiveDays}d`] }
  }
  if (effectiveDays <= 365) {
    return { health: "stale", reasons: [`inactive_${effectiveDays}d`] }
  }
  return { health: "abandoned", reasons: [`inactive_${effectiveDays}d`] }
}

export function extractPrimaryCommitAuthors(
  commitAuthorLogins: ReadonlyArray<string>
): Array<string> {
  const counts = new Map<string, number>()
  let total = 0
  for (const raw of commitAuthorLogins) {
    const login = String.toLowerCase(String.trim(raw))
    if (login.length === 0 || isBotLogin(login)) continue
    counts.set(login, (counts.get(login) ?? 0) + 1)
    total += 1
  }
  if (total === 0) return []
  const minCommits = total >= 2 ? 2 : 1
  const primary: Array<string> = []
  for (const [login, count] of counts) {
    if (count >= minCommits && count / total >= PRIMARY_AUTHOR_MIN_SHARE) {
      primary.push(login)
    }
  }
  return primary
}

export function isRepoOwnershipMismatch(input: {
  readonly hasGitHubMetrics: boolean
  readonly stars: number
  readonly scope: string | null
  readonly owner: string | null
  readonly repoName: string
  readonly hasProvenance: boolean | null
  readonly npmMaintainers: ReadonlyArray<string>
}): boolean {
  return input.hasGitHubMetrics &&
    input.stars >= 250 &&
    input.scope !== null &&
    input.owner !== null &&
    input.scope !== input.owner &&
    !String.includes(input.scope)(input.owner) &&
    !String.includes(input.scope)(input.repoName) &&
    input.hasProvenance !== true &&
    !Array.some(input.npmMaintainers, (m) => String.toLowerCase(m) === input.owner)
}

export function buildPackageIdentities(input: {
  readonly owner: string | null
  readonly scope: string | null
  readonly npmCreator: string | null
  readonly npmMaintainers: ReadonlyArray<string>
  readonly primaryCommitAuthors: ReadonlyArray<string>
}): ReadonlySet<string> {
  const ids = new Set<string>()
  if (input.owner !== null) {
    const cleanOwner = String.toLowerCase(String.trim(input.owner))
    if (cleanOwner.length > 0) ids.add(`handle:${cleanOwner}`)
  }

  const addHumanHandle = (raw: string | null | undefined) => {
    if (raw === undefined || raw === null) return
    const clean = String.toLowerCase(String.trim(raw))
    if (clean.length > 0 && !isBotLogin(clean)) {
      ids.add(`handle:${clean}`)
    }
  }
  addHumanHandle(input.npmCreator)
  for (const m of input.npmMaintainers) addHumanHandle(m)
  for (const a of input.primaryCommitAuthors) addHumanHandle(a)

  if (input.scope !== null) {
    const cleanScope = String.toLowerCase(String.trim(input.scope))
    if (cleanScope.length > 0) ids.add(`scope:${cleanScope}`)
  }

  return ids
}

export function hasOverlappingIdentity(
  a: ReadonlySet<string>,
  b: ReadonlySet<string>
): boolean {
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a]
  for (const id of smaller) {
    if (larger.has(id)) return true
  }
  return false
}

export function computeEcosystemDependents(
  entries: ReadonlyArray<{
    readonly name: string
    readonly authorKey: string
    readonly identities: ReadonlySet<string>
    readonly allDepNames: ReadonlyArray<string>
  }>
): Map<string, number> {
  const byName = new Map(Array.map(entries, (e) => [e.name, e] as const))
  const depsByPkg = new Map<string, Set<string>>()

  for (const entry of entries) {
    for (const dep of entry.allDepNames) {
      const target = byName.get(dep)
      if (target === undefined) continue
      if (target.authorKey === entry.authorKey) continue
      if (hasOverlappingIdentity(entry.identities, target.identities)) continue
      const set = depsByPkg.get(dep) ?? new Set<string>()
      set.add(entry.authorKey)
      depsByPkg.set(dep, set)
    }
  }

  const counts = new Map<string, number>()
  for (const [pkgName, set] of depsByPkg) {
    counts.set(pkgName, set.size)
  }
  return counts
}
