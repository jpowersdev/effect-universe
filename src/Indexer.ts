import {
  Array,
  Config,
  Console,
  DateTime,
  Duration,
  Effect,
  Number,
  Option,
  Order,
  Predicate,
  Record,
  Redacted,
  Result,
  Schema,
  String
} from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { ChildProcess, ChildProcessSpawner } from "effect/process"
import semver from "semver"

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

export const GitHubRepoMetricsSchema = Schema.Struct({
  repo: Schema.String,
  description: Schema.NullOr(Schema.String),
  archived: Schema.Boolean,
  stars: Schema.Finite,
  forks: Schema.Finite,
  homepageUrl: Schema.NullOr(Schema.String),
  pushedAt: Schema.String,
  daysSincePush: Schema.Finite,
  createdAt: Schema.optional(Schema.String),
  repoAgeDays: Schema.optional(Schema.Finite),
  commitsLast90d: Schema.optional(Schema.Finite),
  activeWeeksLast90d: Schema.optional(Schema.Finite),
  externalPrContributors: Schema.optional(Schema.Finite),
  externalIssueAuthors: Schema.optional(Schema.Finite)
})
export type GitHubRepoMetrics = typeof GitHubRepoMetricsSchema.Type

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

const MS_PER_DAY = 86_400_000
const MS_PER_WEEK = 7 * MS_PER_DAY

const KNOWN_BOT_LOGIN_RE =
  /(?:\[bot\]|-bot|_bot|^dependabot|^renovate|^github-actions|^changeset-bot|^changesets|^codecov|^snyk-bot|^allcontributors|^greenkeeper|^mergify|^coderabbit|^copilot|^devin-ai|^claude|^cursor-bot|^vercel|^netlify|^imgbot|^pre-commit-ci|^semantic-release-bot|^release-please)/i

const INTERNAL_ASSOCIATIONS = new Set(["OWNER", "MEMBER", "COLLABORATOR"])
const PRIMARY_AUTHOR_MIN_SHARE = 0.35

const optNull = <S extends Schema.Top>(s: S) => s.pipe(Schema.NullOr, Schema.optional)

const StringRecordSchema = Schema.Record(Schema.String, Schema.String)

const NpmSearchObjectSchema = Schema.Struct({
  package: Schema.optional(
    Schema.Struct({
      name: Schema.optional(Schema.String)
    })
  )
})

const NpmSearchResponseSchema = Schema.Struct({
  objects: NpmSearchObjectSchema.pipe(Schema.Array, Schema.optional)
})

const EcosysteMsDependentsSchema = Schema.Array(
  Schema.Struct({
    name: Schema.optional(Schema.String)
  })
)

const NpmMaintainerSchema = Schema.Union([
  Schema.String,
  Schema.Struct({ name: Schema.optional(Schema.String) })
])

const NpmRepositorySchema = Schema.Union([
  Schema.String,
  Schema.Struct({ url: Schema.optional(Schema.String) })
])

const NpmLicenseSchema = Schema.Union([
  Schema.String,
  Schema.Struct({ type: Schema.optional(Schema.String) })
])

const NpmVersionDocSchema = Schema.Struct({
  name: Schema.optional(Schema.String),
  description: optNull(Schema.String),
  keywords: Schema.Unknown.pipe(Schema.Array, Schema.optional),
  deprecated: Schema.optional(Schema.Union([Schema.String, Schema.Boolean])),
  homepage: optNull(Schema.String),
  repository: optNull(NpmRepositorySchema),
  license: optNull(NpmLicenseSchema),
  bin: Schema.optional(Schema.Unknown),
  exports: Schema.optional(Schema.Unknown),
  main: optNull(Schema.String),
  module: optNull(Schema.String),
  dependencies: Schema.optional(StringRecordSchema),
  peerDependencies: Schema.optional(StringRecordSchema),
  peerDependenciesMeta: Schema.optional(
    Schema.Record(
      Schema.String,
      Schema.Struct({ optional: Schema.optional(Schema.Boolean) })
    )
  ),
  optionalDependencies: Schema.optional(StringRecordSchema),
  dist: Schema.optional(
    Schema.Struct({
      attestations: Schema.optional(
        Schema.Struct({
          provenance: Schema.optional(Schema.Unknown)
        })
      )
    })
  ),
  npmUser: Schema.optional(
    Schema.Struct({
      name: Schema.optional(Schema.String)
    })
  )
}).pipe(Schema.encodeKeys({ npmUser: "_npmUser" }))
type NpmVersionDoc = typeof NpmVersionDocSchema.Type

const NpmPackumentSchema = Schema.Struct({
  "dist-tags": Schema.optional(StringRecordSchema),
  time: Schema.optional(StringRecordSchema),
  versions: Schema.optional(Schema.Record(Schema.String, NpmVersionDocSchema)),
  maintainers: NpmMaintainerSchema.pipe(Schema.Array, Schema.optional)
})

const NpmTimelineDocSchema = Schema.Struct({
  "dist-tags": Schema.optional(StringRecordSchema),
  time: Schema.optional(StringRecordSchema)
})

const NpmSingleDownloadSchema = Schema.Struct({
  downloads: Schema.optional(Schema.Finite)
})

const NpmBulkDownloadSchema = Schema.Record(
  Schema.String,
  Schema.NullOr(NpmSingleDownloadSchema)
)

const GhAuthorInnerSchema = Schema.Struct({
  typeName: Schema.optional(Schema.String),
  login: Schema.optional(Schema.String)
}).pipe(Schema.encodeKeys({ typeName: "__typename" }))

const GhAuthorNodeSchema = Schema.Struct({
  authorAssociation: optNull(Schema.String),
  author: optNull(GhAuthorInnerSchema)
})
type GhAuthorNode = typeof GhAuthorNodeSchema.Type

const GhCommitAuthorSchema = Schema.Struct({
  user: optNull(
    Schema.Struct({
      login: Schema.optional(Schema.String)
    })
  )
})

const GhCommitNodeSchema = Schema.Struct({
  committedDate: Schema.optional(Schema.String),
  author: optNull(GhCommitAuthorSchema)
})

const GhHistorySchema = Schema.Struct({
  totalCount: Schema.optional(Schema.Finite),
  nodes: GhCommitNodeSchema.pipe(Schema.NullOr, Schema.Array, Schema.optional)
})

const GhBranchTargetSchema = Schema.Struct({
  history: optNull(GhHistorySchema)
})

const GhBranchRefSchema = Schema.Struct({
  target: optNull(GhBranchTargetSchema)
})

const GhAuthorNodesConnectionSchema = Schema.Struct({
  nodes: GhAuthorNodeSchema.pipe(Schema.NullOr, Schema.Array, Schema.optional)
})

const GhRepoNodeSchema = Schema.Struct({
  nameWithOwner: Schema.optional(Schema.String),
  description: optNull(Schema.String),
  isArchived: Schema.optional(Schema.Boolean),
  stargazerCount: Schema.optional(Schema.Finite),
  forkCount: Schema.optional(Schema.Finite),
  homepageUrl: optNull(Schema.String),
  createdAt: optNull(Schema.String),
  pushedAt: optNull(Schema.String),
  defaultBranchRef: optNull(GhBranchRefSchema),
  pullRequests: optNull(GhAuthorNodesConnectionSchema),
  issues: optNull(GhAuthorNodesConnectionSchema)
})

const GhGraphQlResponseSchema = Schema.Struct({
  data: optNull(Schema.Record(Schema.String, Schema.NullOr(GhRepoNodeSchema)))
})

interface EffectTimeline {
  readonly latestV4: string
  readonly latestV3: string
  readonly v4GaDate: string
  readonly v4BetaStartDate: string
  readonly v3GaDate: string
  readonly v4Minors: ReadonlyArray<{ readonly minor: string; readonly date: string }>
}

function parseEpochMillis(isoDate: string): number | null {
  return Option.match(DateTime.make(isoDate), {
    onNone: () => null,
    onSome: (dt) => DateTime.toEpochMillis(dt)
  })
}

function daysBetween(isoDate: string, nowMs: number): number {
  const t = parseEpochMillis(isoDate)
  if (t === null) return 9999
  return Math.max(0, Math.floor((nowMs - t) / MS_PER_DAY))
}

function formatYearMonth(epochMs: number): string {
  return Option.match(DateTime.make(epochMs), {
    onNone: () => "1970-01",
    onSome: (dt) => dt.pipe(DateTime.formatIso, String.slice(0, 7))
  })
}

function getRepoUrl(repository: NpmVersionDoc["repository"]): string | null {
  if (repository === undefined || repository === null) return null
  if (typeof repository === "string") return repository
  return repository.url ?? null
}

function getLicenseString(license: NpmVersionDoc["license"]): string | null {
  if (license === undefined || license === null) return null
  if (typeof license === "string") return license
  return license.type ?? null
}

function extractGithubRepo(
  repository: NpmVersionDoc["repository"],
  homepage: string | null
): string | null {
  const candidates: Array<string> = []
  const repoUrl = getRepoUrl(repository)
  if (repoUrl !== null) candidates.push(repoUrl)
  if (homepage !== null) candidates.push(homepage)

  for (const raw of candidates) {
    const mOpt = String.match(
      /github\.com[:/]([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:[/?#]|$)/i
    )(raw)
    if (Option.isNone(mOpt)) continue
    const owner = mOpt.value[1]
    const repoRaw = mOpt.value[2]
    if (owner !== undefined && repoRaw !== undefined) {
      const repo = String.replace(/\.git$/i, "")(repoRaw)
      if (String.toLowerCase(owner) === "effect-ts") continue
      return `${owner}/${repo}`
    }
  }
  return null
}

function extractExtHumans(nodes: ReadonlyArray<GhAuthorNode | null> | undefined): Array<string> {
  if (nodes === undefined) return []
  const seen = new Set<string>()
  for (const item of nodes) {
    if (item === null) continue
    const author = item.author
    if (author === undefined || author === null) continue
    if (author.typeName !== "User") continue
    if (INTERNAL_ASSOCIATIONS.has(item.authorAssociation ?? "")) continue
    const login = String.toLowerCase(String.trim(author.login ?? ""))
    if (login.length === 0 || KNOWN_BOT_LOGIN_RE.test(login)) continue
    seen.add(login)
  }
  return Array.fromIterable(seen)
}

function getScope(pkgName: string): string | null {
  if (!String.startsWith("@")(pkgName)) return null
  const first = Array.head(String.split("/")(pkgName))
  return Option.match(first, {
    onNone: () => null,
    onSome: (s) => String.toLowerCase(s)
  })
}

export function extractPrimaryCommitAuthors(
  commitAuthorLogins: ReadonlyArray<string>
): Array<string> {
  const counts = new Map<string, number>()
  let total = 0
  for (const raw of commitAuthorLogins) {
    const login = String.toLowerCase(String.trim(raw))
    if (login.length === 0 || KNOWN_BOT_LOGIN_RE.test(login)) continue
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
    if (clean.length > 0 && !KNOWN_BOT_LOGIN_RE.test(clean)) {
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

type FetchResult =
  | { readonly ok: true; readonly data: unknown }
  | { readonly ok: false; readonly status: number }

const fetchJsonWithRetry = Effect.fn("fetchJsonWithRetry")(function*(
  url: string,
  headers?: Readonly<Record<string, string>>,
  timeoutMs = 12_000,
  maxRetries = 2
): Effect.fn.Return<FetchResult, never, HttpClient.HttpClient> {
  const client = yield* HttpClient.HttpClient
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let req = HttpClientRequest.get(url)
    if (headers !== undefined) {
      for (const [k, v] of Record.toEntries(headers)) {
        req = HttpClientRequest.setHeader(req, k, v)
      }
    }
    const res = yield* client
      .execute(req)
      .pipe(
        Effect.timeoutOption(Duration.millis(timeoutMs)),
        Effect.orElseSucceed((): Option.Option<never> => Option.none())
      )
    if (Option.isNone(res)) {
      if (attempt < maxRetries) {
        yield* Effect.sleep(Duration.millis(400 * (attempt + 1)))
        continue
      }
      return { ok: false, status: 0 }
    }
    const status = res.value.status
    if (status === 429 || (status >= 500 && status < 600)) {
      if (attempt < maxRetries) {
        const retryHeader = res.value.headers["retry-after"]
        const retryAfterOpt = retryHeader !== undefined ? Number.parse(retryHeader) : Option.none()
        const waitMs = Option.isSome(retryAfterOpt) && retryAfterOpt.value > 0
          ? Math.min(10_000, retryAfterOpt.value * 1000)
          : 1_200 * (attempt + 1)
        yield* Effect.sleep(Duration.millis(waitMs))
        continue
      }
      return { ok: false, status }
    }
    if (status < 200 || status >= 300) {
      return { ok: false, status }
    }
    const data = yield* res.value.json.pipe(Effect.orElseSucceed(() => null))
    if (data !== null) {
      return { ok: true, data }
    }
    return { ok: false, status }
  }
  return { ok: false, status: 0 }
})

const fetchDecoded = <A>(
  url: string,
  schema: Schema.Decoder<A>,
  headers?: Readonly<Record<string, string>>,
  timeoutMs = 12_000
): Effect.Effect<Option.Option<A>, never, HttpClient.HttpClient> =>
  fetchJsonWithRetry(url, headers, timeoutMs).pipe(
    Effect.flatMap((res) =>
      res.ok
        ? Schema.decodeUnknownEffect(schema)(res.data).pipe(
          Effect.asSome,
          Effect.orElseSucceed((): Option.Option<A> => Option.none())
        )
        : Effect.succeedNone
    )
  )

const compareMinorDate: Order.Order<{ readonly minor: string; readonly date: string }> = (a, b) =>
  String.localeCompare(b.date)(a.date)

/**
 * Fetch the live `effect` release timeline directly from the npm registry.
 */
export const fetchEffectTimeline = Effect.fn("fetchEffectTimeline")(function*() {
  const docOpt = yield* fetchDecoded(
    "https://registry.npmjs.org/effect",
    NpmTimelineDocSchema,
    undefined,
    20_000
  )
  if (Option.isNone(docOpt)) {
    return {
      latestV4: "4.2.1",
      latestV3: "3.22.6",
      v4GaDate: "2026-10-01T00:00:00.000Z",
      v4BetaStartDate: "2026-02-18T00:00:00.000Z",
      v3GaDate: "2024-04-16T00:00:00.000Z",
      v4Minors: [{ minor: "4.0", date: "2026-10-01T00:00:00.000Z" }]
    } satisfies EffectTimeline
  }

  const doc = docOpt.value
  const distTags = doc["dist-tags"] ?? {}
  const timeMap = doc.time ?? {}
  const latestV4 = distTags.latest ?? "4.0.0"
  const latestV3 = distTags.prev ?? "3.22.0"

  const v4MinorDates = new Map<string, string>()
  const v4GaDate = timeMap["4.0.0"] ?? "2026-10-01T00:00:00.000Z"
  const v4BetaStartDate = timeMap["4.0.0-beta.0"] ?? "2026-02-18T00:00:00.000Z"
  const v3GaDate = timeMap["3.0.0"] ?? "2024-04-16T00:00:00.000Z"

  for (const [ver, iso] of Record.toEntries(timeMap)) {
    const parsed = semver.parse(ver)
    if (parsed === null || parsed.prerelease.length > 0) continue
    if (parsed.major === 4) {
      const key = `${parsed.major}.${parsed.minor}`
      const existing = v4MinorDates.get(key)
      if (existing === undefined || iso < existing) v4MinorDates.set(key, iso)
    }
  }

  const v4Minors = Array.sort(
    Array.map(Array.fromIterable(v4MinorDates.entries()), ([minor, date]) => ({ minor, date })),
    compareMinorDate
  )

  return {
    latestV4,
    latestV3,
    v4GaDate,
    v4BetaStartDate,
    v3GaDate,
    v4Minors
  } satisfies EffectTimeline
})

/**
 * Multi-channel npm + ecosyste.ms discovery, plus previously known package names
 * from `data/index.json` so packages don't vanish on npm search pagination jitter.
 */
export const discoverPackageNames = Effect.fn("discoverPackageNames")(function*(
  knownPackages: ReadonlyArray<string>
) {
  const names = new Set<string>()
  for (const p of knownPackages) {
    const clean = String.trim(p)
    if (clean.length > 0 && clean !== "effect" && !String.startsWith("@effect/")(clean)) {
      names.add(clean)
    }
  }

  const queries: ReadonlyArray<{ readonly query: string; readonly max: number }> = [
    { query: "keywords:effect-ts", max: 5000 },
    { query: "keywords:effect", max: 5000 },
    { query: "effect-ts", max: 500 },
    { query: "effect", max: 1000 }
  ]

  for (const { max, query } of queries) {
    for (let from = 0; from < max; from += 250) {
      const url = `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(query)}&size=250&from=${from}`
      const dataOpt = yield* fetchDecoded(url, NpmSearchResponseSchema)
      const objs = Option.match(dataOpt, {
        onNone: () => [],
        onSome: (d) => d.objects ?? []
      })
      if (objs.length === 0) break
      for (const o of objs) {
        const n = o.package?.name
        if (n !== undefined && n.length > 0 && n !== "effect" && !String.startsWith("@effect/")(n)) {
          names.add(n)
        }
      }
      if (objs.length < 250) break
    }
  }

  for (const targetPkg of ["effect", "@effect%2Fplatform"]) {
    for (let page = 1; page <= 5; page++) {
      const ecoOpt = yield* fetchDecoded(
        `https://packages.ecosyste.ms/api/v1/registries/npmjs.org/packages/${targetPkg}/dependent_packages?per_page=100&page=${page}`,
        EcosysteMsDependentsSchema
      )
      if (Option.isNone(ecoOpt) || ecoOpt.value.length === 0) break
      for (const item of ecoOpt.value) {
        const n = item.name
        if (n !== undefined && n.length > 0 && n !== "effect" && !String.startsWith("@effect/")(n)) {
          names.add(n)
        }
      }
      if (ecoOpt.value.length < 100) break
    }
  }

  yield* Console.log(
    `[discover] Found ${names.size} unique candidate packages (incl. ${knownPackages.length} previously known)`
  )
  return Array.fromIterable(names)
})

function hasNonEmptyBin(bin: unknown): boolean {
  if (typeof bin === "string") return bin.length > 0
  if (Predicate.isObject(bin)) {
    return Record.keys(bin).length > 0
  }
  return false
}

function classifyDepAndRole(doc: NpmVersionDoc): {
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

  if (effectDepKind === "none") {
    if (
      isTooling &&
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

function detectEffectTarget(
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

  const satisfiesLatestV4 = semver.satisfies(timeline.latestV4, valid)
  const satisfiesLatestV3 = semver.satisfies(timeline.latestV3, valid)
  const hitsV4 = semver.intersects(valid, ">=4.0.0 <5.0.0-0")
  const hitsV4Beta = !hitsV4 &&
    semver.intersects(valid, ">=4.0.0-alpha.0 <4.0.0", { includePrerelease: true })
  const hitsV3 = semver.intersects(valid, ">=3.0.0 <4.0.0-0")
  const hitsV2 = semver.intersects(valid, ">=2.0.0 <3.0.0-0")

  let target: EffectTarget = "unknown"
  if (hitsV4 && hitsV3 && pubMs !== null && pubMs >= v4BetaMs) {
    target = "v3+v4"
  } else if (hitsV4 && (pubMs === null || pubMs >= v4BetaMs)) {
    target = "v4"
  } else if (hitsV4Beta) {
    target = "v4-beta"
  } else if (hitsV3 && (pubMs === null || pubMs >= v3GaMs - 60 * MS_PER_DAY)) {
    target = "v3"
  } else if (hitsV2) {
    target = "v2"
  } else if (hitsV4 && pubMs !== null && pubMs < v4GaMs) {
    target = "v3"
  }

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

function classifyHealth(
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

const resolveGitHubToken = Effect.fn("resolveGitHubToken")(function*() {
  const token1 = yield* Config.option(Config.Redacted("GITHUB_TOKEN")).pipe(
    Effect.orElseSucceed((): Option.Option<Redacted.Redacted> => Option.none())
  )
  if (Option.isSome(token1)) {
    const val = token1.value.pipe(Redacted.value, String.trim)
    if (val.length > 0) return Option.some(val)
  }
  const token2 = yield* Config.option(Config.Redacted("GH_TOKEN")).pipe(
    Effect.orElseSucceed((): Option.Option<Redacted.Redacted> => Option.none())
  )
  if (Option.isSome(token2)) {
    const val = token2.value.pipe(Redacted.value, String.trim)
    if (val.length > 0) return Option.some(val)
  }
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner
  const cliOut = yield* spawner
    .string(ChildProcess.make("gh", ["auth", "token"]))
    .pipe(Effect.orElseSucceed(() => ""))
  const trimmed = String.trim(cliOut)
  return trimmed.length > 0 ? Option.some(trimmed) : Option.none()
})

const compareVersionTs: Order.Order<{ readonly ver: string; readonly ts: number }> = (a, b) =>
  a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0

interface RawHydrated {
  readonly name: string
  readonly latestVersion: string
  readonly description: string
  readonly keywords: ReadonlyArray<string>
  readonly latestPublishedAt: string
  readonly createdAt: string
  readonly versionCount: number
  readonly role: PackageRole
  readonly effectDepKind: EffectDepKind
  readonly effectRange: string | null
  readonly npmDeprecated: boolean
  readonly hasProvenance: boolean | null
  readonly releaseWeeksLast90d: number
  readonly totalReleaseWeeks: number
  readonly releaseMonthsLast180d: number
  readonly totalReleaseMonths: number
  readonly homepage: string | null
  readonly repositoryUrl: string | null
  readonly githubRepo: string | null
  readonly license: string | null
  readonly npmCreator: string | null
  readonly npmMaintainers: ReadonlyArray<string>
  readonly allDepNames: ReadonlyArray<string>
}

interface GhBatchResult {
  readonly metrics: GitHubRepoMetrics
  readonly extPrLogins: ReadonlyArray<string>
  readonly extIssueLogins: ReadonlyArray<string>
  readonly primaryCommitAuthors: ReadonlyArray<string>
}

/**
 * Full Effect-native collection pipeline:
 *   npm discovery + known packages -> /latest filter (with 404 beta-only fallback)
 *   -> full packument + cadence + provenance -> weekly downloads (with 429 retry + prior fallback)
 *   -> GitHub GraphQL (metadata, 90d commits, external human PR/issues)
 */
export const collectIndexDocument = Effect.fn("collectIndexDocument")(function*(options: {
  readonly previousDoc?: IndexDocument | null
}) {
  const nowDt = yield* DateTime.now
  const nowMs = DateTime.toEpochMillis(nowDt)
  const nowIso = DateTime.formatIso(nowDt)
  const timeline = yield* fetchEffectTimeline()
  yield* Console.log(
    `[timeline] effect latest v4=${timeline.latestV4}, v3=${timeline.latestV3}`
  )

  const prevByName = new Map<string, IndexedPackage>(
    Array.map(options.previousDoc?.packages ?? [], (p) => [p.name, p] as const)
  )
  const candidates = yield* discoverPackageNames(Array.fromIterable(prevByName.keys()))

  // Stage 1: fast /latest filter (with 404 fallback to abbreviated packument for beta-only packages)
  yield* Console.log(`[stage1] Checking /latest manifests for ${candidates.length} candidates...`)
  const matchedNames: Array<string> = []
  yield* Effect.forEach(
    candidates,
    Effect.fn("stage1Check")(function*(name: string) {
      const res = yield* fetchJsonWithRetry(`https://registry.npmjs.org/${name}/latest`)
      let docOpt: Option.Option<NpmVersionDoc> = Option.none()
      if (res.ok) {
        docOpt = yield* Schema.decodeUnknownEffect(NpmVersionDocSchema)(res.data).pipe(
          Effect.asSome,
          Effect.orElseSucceed((): Option.Option<NpmVersionDoc> => Option.none())
        )
      } else if (res.status === 404) {
        const abbrOpt = yield* fetchDecoded(
          `https://registry.npmjs.org/${name}`,
          NpmPackumentSchema,
          { Accept: "application/vnd.npm.install-v1+json" }
        )
        if (Option.isSome(abbrOpt)) {
          const abbr = abbrOpt.value
          const tags = abbr["dist-tags"] ?? {}
          const versions = abbr.versions ?? {}
          const fallbackVer = tags.latest ??
            tags.beta ??
            tags.next ??
            Option.getOrUndefined(Array.last(Record.keys(versions)))
          if (fallbackVer !== undefined) {
            docOpt = Option.fromNullishOr(versions[fallbackVer])
          }
        }
      }

      if (Option.isNone(docOpt)) {
        if (!res.ok && res.status !== 404 && prevByName.has(name)) {
          matchedNames.push(name)
        }
        return
      }
      const { role } = classifyDepAndRole(docOpt.value)
      if (role === "built_for_effect" || role === "effect_tooling") {
        matchedNames.push(name)
      }
    }),
    { concurrency: 14, discard: true }
  )
  yield* Console.log(`[stage1] Kept ${matchedNames.length} Effect libraries/tooling packages`)

  // Stage 2: polite full packument hydration (doc.time cadence + SLSA provenance + metadata)
  yield* Console.log(`[stage2] Hydrating full packuments for ${matchedNames.length} packages...`)
  const cutoff90d = nowMs - 90 * MS_PER_DAY
  const cutoff180d = nowMs - 180 * MS_PER_DAY
  const v4GaMs = parseEpochMillis(timeline.v4GaDate)

  const hydrated: Array<RawHydrated> = []
  yield* Effect.forEach(
    matchedNames,
    Effect.fn("stage2Hydrate")(function*(name: string) {
      yield* Effect.sleep(Duration.millis(40))
      const docOpt = yield* fetchDecoded(
        `https://registry.npmjs.org/${name}`,
        NpmPackumentSchema,
        undefined,
        15_000
      )
      if (Option.isNone(docOpt)) return
      const doc = docOpt.value

      const tags = doc["dist-tags"] ?? {}
      const versions = doc.versions ?? {}
      const latestVer = tags.latest ??
        tags.beta ??
        tags.next ??
        Option.getOrUndefined(Array.last(Record.keys(versions)))
      if (latestVer === undefined) return
      const v = versions[latestVer]
      if (v === undefined) return

      const { effectDepKind, effectRange, role } = classifyDepAndRole(v)
      if (role !== "built_for_effect" && role !== "effect_tooling") return

      const times = doc.time ?? {}
      const allWeeks = new Set<number>()
      const weeks90 = new Set<number>()
      const allMonths = new Set<string>()
      const months180 = new Set<string>()
      const versionTimestamps: Array<{ readonly ver: string; readonly ts: number }> = []

      for (const [k, iso] of Record.toEntries(times)) {
        if (k === "created" || k === "modified") continue
        const ts = parseEpochMillis(iso)
        if (ts === null) continue
        versionTimestamps.push({ ver: k, ts })
        const wk = Math.floor(ts / MS_PER_WEEK)
        const mo = formatYearMonth(ts)
        allWeeks.add(wk)
        allMonths.add(mo)
        if (ts >= cutoff180d) months180.add(mo)
        if (ts >= cutoff90d) weeks90.add(wk)
      }

      const sortedVersions = Array.sort(versionTimestamps, compareVersionTs)
      let npmCreator: string | null = null
      for (const { ver } of Array.take(sortedVersions, 5)) {
        const verDoc = versions[ver]
        if (verDoc === undefined) continue
        const pubName = verDoc.npmUser?.name !== undefined ? String.trim(verDoc.npmUser.name) : ""
        if (pubName.length > 0 && !KNOWN_BOT_LOGIN_RE.test(pubName)) {
          npmCreator = pubName
          break
        }
      }

      const npmMaintainers = Array.filterMap(doc.maintainers ?? [], (m) => {
        const raw = typeof m === "string" ? m : m.name ?? ""
        const clean = String.trim(raw)
        return clean.length > 0 && !KNOWN_BOT_LOGIN_RE.test(clean)
          ? Result.succeed(clean)
          : Result.failVoid
      })

      const homepage = v.homepage ?? null
      const repositoryUrl = getRepoUrl(v.repository)
      const githubRepo = extractGithubRepo(v.repository, homepage)
      const hasProvenance = v.dist?.attestations?.provenance !== undefined
      const allDepNames = [
        ...Record.keys(v.dependencies ?? {}),
        ...Record.keys(v.peerDependencies ?? {}),
        ...Record.keys(v.optionalDependencies ?? {})
      ]
      const npmDeprecated = typeof v.deprecated === "string"
        ? v.deprecated.length > 0
        : v.deprecated === true

      hydrated.push({
        name,
        latestVersion: latestVer,
        description: v.description ?? "",
        keywords: Array.map(v.keywords ?? [], (k) => globalThis.String(k)),
        latestPublishedAt: times[latestVer] ?? times.modified ?? times.created ?? nowIso,
        createdAt: times.created ?? times[latestVer] ?? nowIso,
        versionCount: sortedVersions.length > 0 ? sortedVersions.length : Record.keys(versions).length,
        role,
        effectDepKind,
        effectRange,
        npmDeprecated,
        hasProvenance,
        releaseWeeksLast90d: Math.min(13, weeks90.size),
        totalReleaseWeeks: allWeeks.size,
        releaseMonthsLast180d: Math.min(6, months180.size),
        totalReleaseMonths: allMonths.size,
        homepage,
        repositoryUrl,
        githubRepo,
        license: getLicenseString(v.license),
        npmCreator,
        npmMaintainers,
        allDepNames
      })
    }),
    { concurrency: 5, discard: true }
  )

  // Stage 3: Weekly downloads (bulk for unscoped, polite for scoped)
  yield* Console.log(`[stage3] Fetching weekly downloads for ${hydrated.length} packages...`)
  const downloads = new Map<string, number | null>()
  const unscoped = Array.filter(
    Array.map(hydrated, (h) => h.name),
    (n) => !String.startsWith("@")(n)
  )
  const scoped = Array.filter(
    Array.map(hydrated, (h) => h.name),
    (n) => String.startsWith("@")(n)
  )

  for (const chunk of Array.chunksOf(unscoped, 100)) {
    const joined = Array.join(chunk, ",")
    if (chunk.length === 1) {
      const singleOpt = yield* fetchDecoded(
        `https://api.npmjs.org/downloads/point/last-week/${joined}`,
        NpmSingleDownloadSchema
      )
      const pkgName = Option.getOrUndefined(Array.head(chunk))
      if (pkgName !== undefined && Option.isSome(singleOpt)) {
        downloads.set(pkgName, singleOpt.value.downloads ?? 0)
      }
    } else {
      const bulkOpt = yield* fetchDecoded(
        `https://api.npmjs.org/downloads/point/last-week/${joined}`,
        NpmBulkDownloadSchema
      )
      if (Option.isSome(bulkOpt)) {
        for (const pkg of chunk) {
          downloads.set(pkg, bulkOpt.value[pkg]?.downloads ?? 0)
        }
      }
    }
  }

  yield* Effect.forEach(
    scoped,
    Effect.fn("fetchScopedDownload")(function*(pkg: string) {
      yield* Effect.sleep(Duration.millis(90))
      const res = yield* fetchJsonWithRetry(
        `https://api.npmjs.org/downloads/point/last-week/${pkg}`
      )
      if (res.ok) {
        const decoded = yield* Schema.decodeUnknownEffect(NpmSingleDownloadSchema)(res.data).pipe(
          Effect.orElseSucceed(() => ({ downloads: 0 }))
        )
        downloads.set(pkg, decoded.downloads ?? 0)
      } else if (res.status === 404) {
        downloads.set(pkg, 0)
      } else {
        downloads.set(pkg, prevByName.get(pkg)?.weeklyDownloads ?? null)
      }
    }),
    { concurrency: 3, discard: true }
  )

  // Stage 4: Batched GitHub GraphQL (metadata, 90d commits, external human PR/issues)
  const uniqueRepos = Array.dedupe(
    Array.filterMap(
      hydrated,
      (h) => h.githubRepo !== null ? Result.succeed(String.toLowerCase(h.githubRepo)) : Result.failVoid
    )
  )
  const ghTokenOpt = yield* resolveGitHubToken()
  const ghMap = new Map<string, GhBatchResult>()

  if (Option.isSome(ghTokenOpt) && uniqueRepos.length > 0) {
    const ghToken = ghTokenOpt.value
    yield* Console.log(
      `[stage4] Querying GitHub GraphQL for ${uniqueRepos.length} unique repositories...`
    )
    const since90dIso = Option.match(DateTime.make(nowMs - 90 * MS_PER_DAY), {
      onNone: () => nowIso,
      onSome: DateTime.formatIso
    })
    const batches = Array.chunksOf(uniqueRepos, 12)
    const client = yield* HttpClient.HttpClient

    yield* Effect.forEach(
      batches,
      Effect.fn("ghGraphQlBatch")(function*(batch: ReadonlyArray<string>) {
        const fieldLines = Array.filterMap(batch, (full, j) => {
          const parts = String.split("/")(full)
          const owner = parts[0]
          const name = parts[1]
          if (owner === undefined || name === undefined || owner.length === 0 || name.length === 0) {
            return Result.failVoid
          }
          const safeO = String.replace(/"/g, "")(owner)
          const safeN = String.replace(/"/g, "")(name)
          return Result.succeed(
            `r${j}: repository(owner: "${safeO}", name: "${safeN}") {
              nameWithOwner
              description
              isArchived
              stargazerCount
              forkCount
              homepageUrl
              createdAt
              pushedAt
              defaultBranchRef {
                target {
                  ... on Commit {
                    history(since: "${since90dIso}", first: 50) {
                      totalCount
                      nodes { committedDate author { user { login } } }
                    }
                  }
                }
              }
              pullRequests(states: MERGED, first: 40, orderBy: {field: UPDATED_AT, direction: DESC}) {
                nodes { authorAssociation author { __typename login } }
              }
              issues(first: 40, orderBy: {field: UPDATED_AT, direction: DESC}) {
                nodes { authorAssociation author { __typename login } }
              }
            }`
          )
        })

        const req = HttpClientRequest.post("https://api.github.com/graphql").pipe(
          HttpClientRequest.setHeader("Authorization", `Bearer ${ghToken}`),
          HttpClientRequest.setHeader("User-Agent", "effect-universe-indexer"),
          HttpClientRequest.bodyJsonUnsafe({ query: `query {\n${Array.join(fieldLines, "\n")}\n}` })
        )
        const resOpt = yield* client
          .execute(req)
          .pipe(
            Effect.timeoutOption(Duration.seconds(15)),
            Effect.orElseSucceed((): Option.Option<never> => Option.none())
          )
        if (Option.isNone(resOpt) || resOpt.value.status < 200 || resOpt.value.status >= 300) {
          return
        }
        const rawJson = yield* resOpt.value.json.pipe(Effect.orElseSucceed(() => null))
        const parsedOpt = yield* Schema.decodeUnknownEffect(GhGraphQlResponseSchema)(rawJson).pipe(
          Effect.asSome,
          Effect.orElseSucceed((): Option.Option<typeof GhGraphQlResponseSchema.Type> => Option.none())
        )
        if (Option.isNone(parsedOpt)) return
        const data = parsedOpt.value.data ?? {}

        for (let j = 0; j < batch.length; j++) {
          const full = batch[j]
          if (full === undefined) continue
          const node = data[`r${j}`]
          if (node === undefined || node === null) continue
          const history = node.defaultBranchRef?.target?.history
          const commitDates = Array.filterMap(history?.nodes ?? [], (n) =>
            n !== null && n.committedDate !== undefined
              ? Result.succeed(n.committedDate)
              : Result.failVoid)
          const commitAuthorLogins = Array.filterMap(history?.nodes ?? [], (n) => {
            const login = n?.author?.user?.login
            return login !== undefined ? Result.succeed(login) : Result.failVoid
          })
          const primaryCommitAuthors = extractPrimaryCommitAuthors(commitAuthorLogins)
          const activeWeekSet = new Set<number>()
          for (const iso of commitDates) {
            const ms = parseEpochMillis(iso)
            if (ms !== null) activeWeekSet.add(Math.floor(ms / MS_PER_WEEK))
          }

          const pushedAt = node.pushedAt ?? node.createdAt ?? nowIso
          const createdAt = node.createdAt ?? undefined
          const rawHp = node.homepageUrl !== undefined && node.homepageUrl !== null
            ? String.trim(node.homepageUrl)
            : ""

          ghMap.set(full, {
            metrics: {
              repo: node.nameWithOwner ?? full,
              description: node.description ?? null,
              archived: node.isArchived === true,
              stars: node.stargazerCount ?? 0,
              forks: node.forkCount ?? 0,
              homepageUrl: rawHp.length > 0 ? rawHp : null,
              pushedAt,
              daysSincePush: daysBetween(pushedAt, nowMs),
              createdAt,
              repoAgeDays: createdAt !== undefined ? daysBetween(createdAt, nowMs) : undefined,
              commitsLast90d: history?.totalCount ?? 0,
              activeWeeksLast90d: activeWeekSet.size
            },
            extPrLogins: extractExtHumans(node.pullRequests?.nodes),
            extIssueLogins: extractExtHumans(node.issues?.nodes),
            primaryCommitAuthors
          })
        }
      }),
      { concurrency: 4, discard: true }
    )
  } else {
    yield* Console.log("[stage4] Warning: No GITHUB_TOKEN found; skipping GitHub signals.")
  }

  // Build IndexedPackage records + intra-ecosystem dependents
  const prelim = Array.map(hydrated, (h) => {
    const ghEntry = h.githubRepo !== null ? ghMap.get(String.toLowerCase(h.githubRepo)) : undefined
    const repoParts = h.githubRepo !== null ? String.split("/")(h.githubRepo) : []
    const owner = repoParts[0] !== undefined ? String.toLowerCase(repoParts[0]) : null
    const repoName = repoParts[1] !== undefined ? String.toLowerCase(repoParts[1]) : ""
    const authorKey = owner !== null
      ? `gh:${owner}`
      : h.npmCreator !== null
      ? `npm:${String.toLowerCase(h.npmCreator)}`
      : `pkg:${h.name}`

    const rawScope = getScope(h.name)
    const scope = rawScope !== null ? String.replace(/^@/, "")(rawScope) : null
    const stars = ghEntry?.metrics.stars ?? 0
    const repoOwnershipMismatch = ghEntry !== undefined &&
      stars >= 250 &&
      scope !== null &&
      owner !== null &&
      scope !== owner &&
      !String.includes(scope)(owner) &&
      !String.includes(scope)(repoName) &&
      h.hasProvenance !== true &&
      !Array.some(h.npmMaintainers, (m) => String.toLowerCase(m) === owner)

    let github: GitHubRepoMetrics | null = null
    if (ghEntry !== undefined && !repoOwnershipMismatch) {
      const excluded = new Set<string>(
        Array.filter(
          [
            owner ?? "",
            h.npmCreator !== null ? String.toLowerCase(h.npmCreator) : "",
            ...Array.map(h.npmMaintainers, String.toLowerCase),
            ...ghEntry.primaryCommitAuthors
          ],
          (s) => s.length > 0
        )
      )
      github = {
        ...ghEntry.metrics,
        externalPrContributors: Array.filter(ghEntry.extPrLogins, (u) => !excluded.has(u)).length,
        externalIssueAuthors: Array.filter(ghEntry.extIssueLogins, (u) => !excluded.has(u)).length
      }
    }

    const identities = buildPackageIdentities({
      owner: repoOwnershipMismatch ? null : owner,
      scope: rawScope,
      npmCreator: h.npmCreator,
      npmMaintainers: h.npmMaintainers,
      primaryCommitAuthors: ghEntry !== undefined && !repoOwnershipMismatch ? ghEntry.primaryCommitAuthors : []
    })

    const vt = detectEffectTarget(h.effectRange, h.latestPublishedAt, timeline)
    const ageDays = daysBetween(h.createdAt, nowMs)
    const daysSincePublish = daysBetween(h.latestPublishedAt, nowMs)
    const healthInfo = classifyHealth(h.npmDeprecated, vt.target, daysSincePublish, github)
    const createdMs = parseEpochMillis(h.createdAt)
    const survivedV4Migration = createdMs !== null &&
      v4GaMs !== null &&
      createdMs < v4GaMs &&
      (vt.target === "v4" || vt.target === "v3+v4")

    const pkg: IndexedPackage = {
      name: h.name,
      latestVersion: h.latestVersion,
      description: h.description,
      keywords: h.keywords,
      latestPublishedAt: h.latestPublishedAt,
      createdAt: h.createdAt,
      ageDays,
      daysSincePublish,
      versionCount: h.versionCount,
      role: h.role,
      effectDepKind: h.effectDepKind,
      effectRange: h.effectRange,
      effectTarget: vt.target,
      satisfiesLatestV4: vt.satisfiesLatestV4,
      satisfiesLatestV3: vt.satisfiesLatestV3,
      effectMinorsBehindV4: vt.minorsBehindV4,
      health: healthInfo.health,
      healthReasons: healthInfo.reasons,
      npmDeprecated: h.npmDeprecated,
      hasProvenance: h.hasProvenance,
      weeklyDownloads: downloads.get(h.name) ?? null,
      releaseWeeksLast90d: h.releaseWeeksLast90d,
      totalReleaseWeeks: h.totalReleaseWeeks,
      releaseMonthsLast180d: h.releaseMonthsLast180d,
      totalReleaseMonths: h.totalReleaseMonths,
      survivedV4Migration,
      ecosystemDependents: 0,
      repoOwnershipMismatch,
      homepage: h.homepage,
      repositoryUrl: h.repositoryUrl,
      license: h.license,
      authorKey,
      github
    }
    return { pkg, allDepNames: h.allDepNames, identities }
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
    packages
  } satisfies IndexDocument
})
