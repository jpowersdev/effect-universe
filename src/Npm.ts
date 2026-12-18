/* oxlint-disable effecttsgo/experimental-api-usage */
import {
  Array,
  Console,
  Context,
  DateTime,
  Duration,
  Effect,
  Function,
  Layer,
  Option,
  Order,
  Record,
  Result,
  Schema,
  String
} from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { RateLimiter } from "effect/persistence"
import semver from "semver"

const MS_PER_DAY = 86_400_000
const MS_PER_WEEK = 7 * MS_PER_DAY

export const RELEASE_CHANNEL_TAGS: ReadonlyArray<string> = ["v4", "rc", "beta", "next", "alpha"]

const optNull = <S extends Schema.Top>(s: S) => s.pipe(Schema.NullOr, Schema.optional)

const StringRecordSchema = Schema.Record(Schema.String, Schema.String)

const NpmSearchObjectSchema = Schema.Struct({
  package: Schema.optional(
    Schema.Struct({
      name: Schema.optional(Schema.String),
      date: Schema.optional(Schema.String)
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
  Schema.Struct({ url: Schema.optional(Schema.String), directory: Schema.optional(Schema.Unknown) })
])

const NpmLicenseSchema = Schema.Union([
  Schema.String,
  Schema.Struct({ type: Schema.optional(Schema.String) })
])

export const NpmVersionDocSchema = Schema.Struct({
  name: Schema.optional(Schema.String),
  description: optNull(Schema.String),
  keywords: Schema.Unknown.pipe(Schema.Array, Schema.optional),
  deprecated: Schema.optional(Schema.Union([Schema.String, Schema.Boolean])),
  gitHead: Schema.optional(Schema.Unknown),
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
          url: Schema.optional(Schema.Unknown),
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
export type NpmVersionDoc = typeof NpmVersionDocSchema.Type

const NpmReleaseSchema = Schema.Struct({
  distTags: Schema.String.pipe(Schema.Array, Schema.optional),
  publishedAt: Schema.optional(Schema.String),
  repositoryUrl: Schema.optional(Schema.String),
  repositoryDirectory: Schema.optional(Schema.String),
  gitHead: Schema.optional(Schema.String),
  attestationUrl: Schema.optional(Schema.String),
  deprecated: Schema.optional(Schema.Union([Schema.String, Schema.Literal(true)])),
  dependencies: Schema.optional(StringRecordSchema),
  peerDependencies: Schema.optional(StringRecordSchema),
  optionalDependencies: Schema.optional(StringRecordSchema),
  optionalPeers: Schema.String.pipe(Schema.Array, Schema.optional)
})

export const NpmReleasesSchema = Schema.Record(Schema.String, NpmReleaseSchema)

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

export interface EffectTimeline {
  readonly latestV4: string
  readonly latestV3: string
  readonly v4GaDate: string
  readonly v4BetaStartDate: string
  readonly v3GaDate: string
  readonly v4Minors: ReadonlyArray<{ readonly minor: string; readonly date: string }>
}

export interface LatestManifestResult {
  readonly ok: boolean
  readonly status: number
  readonly doc: Option.Option<NpmVersionDoc>
}

export interface PackumentSelectionInput {
  readonly distTags: Readonly<Record<string, string>>
  readonly versions: Readonly<Record<string, NpmVersionDoc>>
  readonly time: Readonly<Record<string, string>>
}

export interface SelectedPackumentVersion {
  readonly distTag: string
  readonly version: string
}

export type PackumentVersionSelector = (
  input: PackumentSelectionInput
) => Option.Option<SelectedPackumentVersion>

export interface NpmPackumentSummary {
  readonly name: string
  readonly distTag: string
  readonly latestVersion: string
  readonly latestDoc: NpmVersionDoc
  readonly description: string
  readonly keywords: ReadonlyArray<string>
  readonly latestPublishedAt: string
  readonly createdAt: string
  readonly versionCount: number
  readonly npmDeprecated: boolean
  readonly hasProvenance: boolean | null
  readonly releaseWeeksLast90d: number
  readonly totalReleaseWeeks: number
  readonly releaseMonthsLast180d: number
  readonly totalReleaseMonths: number
  readonly homepage: string | null
  readonly repositoryUrl: string | null
  readonly license: string | null
  readonly earlyPublishers: ReadonlyArray<string>
  readonly rawMaintainers: ReadonlyArray<string>
  readonly allDepNames: ReadonlyArray<string>
  readonly releases: typeof NpmReleasesSchema.Type
}

function parseEpochMillis(isoDate: string): number | null {
  return Option.match(DateTime.make(isoDate), {
    onNone: () => null,
    onSome: (dt) => DateTime.toEpochMillis(dt)
  })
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

const nonBlankString = Function.flow(
  Schema.decodeUnknownOption(Schema.NonEmptyString.check(Schema.isPattern(/\S/))),
  Option.getOrUndefined
)

function sortedDependencyMap(dependencies: Readonly<Record<string, string>> | undefined) {
  if (dependencies === undefined) return undefined
  const entries = Array.sortWith(Record.toEntries(dependencies), ([name]) => name, Order.String)
  return entries.length > 0 ? Record.fromEntries(entries) : undefined
}

function collectReleases(
  { distTags, time, versions }: PackumentSelectionInput,
  selectedVersion: string,
  selectedDoc: NpmVersionDoc
): typeof NpmReleasesSchema.Type {
  const releaseDocs = new Map<string, { doc: NpmVersionDoc; tags: Array<string> }>([
    [selectedVersion, { doc: selectedDoc, tags: [] }]
  ])
  for (const tag of Array.sort(["latest", ...RELEASE_CHANNEL_TAGS], Order.String)) {
    const version = distTags[tag]
    if (version === undefined) continue
    const doc = Record.get(versions, version)
    if (Option.isNone(doc)) continue
    const release = releaseDocs.get(version) ?? { doc: doc.value, tags: [] }
    release.tags.push(tag)
    releaseDocs.set(version, release)
  }

  const releaseEntries = Array.sortWith(Array.fromIterable(releaseDocs), ([version]) => version, Order.String)
  return Record.fromEntries(Array.map(releaseEntries, ([version, { doc, tags }]) => {
    const directory = typeof doc.repository === "object" ? doc.repository?.directory : undefined
    const publishedAt = Option.getOrUndefined(Record.get(time, version))
    const optionalPeers = Array.sort(
      Array.filter(
        Record.keys(doc.peerDependencies ?? {}),
        (name) => doc.peerDependenciesMeta?.[name]?.optional === true
      ),
      Order.String
    )
    const release: typeof NpmReleaseSchema.Type = {
      distTags: tags.length > 0 ? tags : undefined,
      publishedAt: nonBlankString(publishedAt),
      repositoryUrl: nonBlankString(getRepoUrl(doc.repository)),
      repositoryDirectory: nonBlankString(directory),
      gitHead: nonBlankString(doc.gitHead),
      attestationUrl: nonBlankString(doc.dist?.attestations?.url),
      deprecated: doc.deprecated === true ? true : nonBlankString(doc.deprecated),
      dependencies: sortedDependencyMap(doc.dependencies),
      peerDependencies: sortedDependencyMap(doc.peerDependencies),
      optionalDependencies: sortedDependencyMap(doc.optionalDependencies),
      optionalPeers: optionalPeers.length > 0 ? optionalPeers : undefined
    }
    return [version, release]
  }))
}

function getLicenseString(license: NpmVersionDoc["license"]): string | null {
  if (license === undefined || license === null) return null
  if (typeof license === "string") return license
  return license.type ?? null
}

type FetchResult =
  | { readonly ok: true; readonly data: unknown }
  | { readonly ok: false; readonly status: number }

const compareMinorDate: Order.Order<{ readonly minor: string; readonly date: string }> = (a, b) =>
  String.localeCompare(b.date)(a.date)

const compareVersionTs: Order.Order<{ readonly ver: string; readonly ts: number }> = (a, b) =>
  a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0

const resolveHostKey = (req: HttpClientRequest.HttpClientRequest): string => {
  try {
    return new URL(req.url).host
  } catch {
    return "npm"
  }
}

const defaultSelectVersion: PackumentVersionSelector = ({ distTags, versions }) => {
  if (distTags.latest !== undefined && versions[distTags.latest] !== undefined) {
    return Option.some({ distTag: "latest", version: distTags.latest })
  }
  if (distTags.beta !== undefined && versions[distTags.beta] !== undefined) {
    return Option.some({ distTag: "beta", version: distTags.beta })
  }
  if (distTags.next !== undefined && versions[distTags.next] !== undefined) {
    return Option.some({ distTag: "next", version: distTags.next })
  }
  return Option.flatMap(
    Array.last(Record.keys(versions)),
    (version) => versions[version] !== undefined ? Option.some({ distTag: "latest", version }) : Option.none()
  )
}

const hasEffectDependency = (doc: NpmVersionDoc): boolean => {
  const depMaps = [doc.peerDependencies, doc.dependencies, doc.optionalDependencies]
  for (const map of depMaps) {
    if (map === undefined) continue
    if (map.effect !== undefined) return true
    for (const key of Record.keys(map)) {
      if (String.startsWith("@effect/")(key)) return true
    }
  }
  return false
}

export const selectStage1ManifestFromPackument = (
  abbr: typeof NpmPackumentSchema.Type
): Option.Option<NpmVersionDoc> => {
  const tags = abbr["dist-tags"] ?? {}
  const versions = abbr.versions ?? {}
  // Prefer any dist-tag (next, beta, rc, alpha, v4, etc.) that declares an Effect dependency
  const tagPriority = ["latest", "next", "beta", "rc", "alpha", ...Record.keys(tags)]
  const visitedTags = new Set<string>()
  for (const tag of tagPriority) {
    if (visitedTags.has(tag)) continue
    visitedTags.add(tag)
    const ver = tags[tag]
    if (ver === undefined) continue
    const doc = versions[ver]
    if (doc !== undefined && hasEffectDependency(doc)) {
      return Option.some(doc)
    }
  }
  const fallbackVer = tags.latest ??
    tags.beta ??
    tags.next ??
    Option.getOrUndefined(Array.last(Record.keys(versions)))
  return fallbackVer !== undefined ? Option.fromNullishOr(versions[fallbackVer]) : Option.none()
}

export class Npm extends Context.Service<Npm>()("effect-universe/Npm", {
  make: Effect.gen(function*() {
    const baseClient = yield* HttpClient.HttpClient
    const limiter = yield* RateLimiter.RateLimiter
    const timedClient = baseClient.pipe(
      HttpClient.transform((effect) =>
        effect.pipe(
          Effect.timeoutOption(Duration.seconds(15)),
          Effect.flatMap(
            Option.match({
              onNone: () => Effect.fail("timeout" as const),
              onSome: Effect.succeed
            })
          )
        )
      )
    )
    const registryClient = timedClient.pipe(
      HttpClient.withRateLimiter({
        limiter,
        key: resolveHostKey,
        algorithm: "token-bucket",
        limit: 7,
        window: "2 seconds",
        times: 3,
        failsWith: "HttpClientError"
      })
    )
    const downloadsClient = timedClient.pipe(
      HttpClient.withRateLimiter({
        limiter,
        key: "api.npmjs.org",
        algorithm: "token-bucket",
        limit: 1,
        window: "1300 millis",
        times: 2,
        failsWith: "HttpClientError"
      })
    )

    const fetchJsonWithRetry = Effect.fn("Npm.fetchJsonWithRetry")(function*(
      url: string,
      headers?: Readonly<Record<string, string>>,
      timeoutMs = 12_000,
      maxRetries = 2
    ): Effect.fn.Return<FetchResult> {
      const activeClient = String.includes("api.npmjs.org")(url) ? downloadsClient : registryClient
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        let req = HttpClientRequest.get(url)
        if (headers !== undefined) {
          for (const [k, v] of Record.toEntries(headers)) {
            req = HttpClientRequest.setHeader(req, k, v)
          }
        }
        const res = yield* activeClient
          .execute(req)
          .pipe(
            Effect.orElseSucceed((): Option.Option<never> => Option.none()),
            Effect.map((v) => Option.isOption(v) ? v : Option.some(v))
          )
        if (Option.isNone(res)) {
          if (attempt < maxRetries) {
            yield* Effect.sleep(Duration.millis(400 * (attempt + 1)))
            continue
          }
          return { ok: false, status: 0 }
        }
        const status = res.value.status
        if (status >= 500 && status < 600) {
          if (attempt < maxRetries) {
            yield* Effect.sleep(Duration.millis(1_000 * (attempt + 1)))
            continue
          }
          return { ok: false, status }
        }
        if (status < 200 || status >= 300) {
          return { ok: false, status }
        }
        const dataOpt = yield* res.value.json.pipe(
          Effect.timeoutOption(Duration.millis(timeoutMs)),
          Effect.orElseSucceed((): Option.Option<unknown> => Option.none())
        )
        if (Option.isSome(dataOpt) && dataOpt.value !== null) {
          return { ok: true, data: dataOpt.value }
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
    ): Effect.Effect<Option.Option<A>> =>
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

    /**
     * Fetch the live `effect` release timeline directly from the npm registry.
     */
    const fetchEffectTimeline = Effect.fn("Npm.fetchEffectTimeline")(function*(): Effect.fn.Return<EffectTimeline> {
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
    const discoverPackageNames = Effect.fn("Npm.discoverPackageNames")(function*(
      knownPackages: ReadonlyArray<string>,
      options?: {
        readonly searchPageDelayMs?: number
        readonly minPublishedAt?: string
      }
    ): Effect.fn.Return<ReadonlyArray<string>> {
      const searchPageDelayMs = options?.searchPageDelayMs ?? 1_000
      const minPublishedMs = options?.minPublishedAt !== undefined
        ? parseEpochMillis(options.minPublishedAt)
        : null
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
        { query: "effect", max: 1500 }
      ]

      let hasRequestedSearchPage = false
      let skippedOldSearchHits = 0
      for (const { max, query } of queries) {
        for (let from = 0; from < max; from += 250) {
          if (hasRequestedSearchPage && searchPageDelayMs > 0) {
            yield* Effect.sleep(Duration.millis(searchPageDelayMs))
          }
          hasRequestedSearchPage = true
          const url = `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(query)}&size=250&from=${from}`
          const res = yield* fetchJsonWithRetry(url, undefined, 15_000, 3)
          if (!res.ok) {
            yield* Console.warn(
              `[discover] npm search "${query}" truncated at from=${from} (HTTP ${res.status})`
            )
            break
          }
          const dataOpt = yield* Schema.decodeUnknownEffect(NpmSearchResponseSchema)(res.data).pipe(
            Effect.asSome,
            Effect.orElseSucceed((): Option.Option<typeof NpmSearchResponseSchema.Type> => Option.none())
          )
          if (Option.isNone(dataOpt)) {
            yield* Console.warn(
              `[discover] npm search "${query}" returned unreadable payload at from=${from}`
            )
            break
          }
          const objs = dataOpt.value.objects ?? []
          if (objs.length === 0) break
          for (const o of objs) {
            const n = o.package?.name
            if (n === undefined || n.length === 0 || n === "effect" || String.startsWith("@effect/")(n)) {
              continue
            }
            if (minPublishedMs !== null && !names.has(n) && o.package?.date !== undefined) {
              const pkgDateMs = parseEpochMillis(o.package.date)
              if (pkgDateMs !== null && pkgDateMs < minPublishedMs) {
                skippedOldSearchHits += 1
                continue
              }
            }
            names.add(n)
          }
          if (objs.length < 250) break
        }
      }

      for (const targetPkg of ["effect", "@effect%2Fplatform"]) {
        for (let page = 1; page <= 2; page++) {
          const ecoRes = yield* fetchJsonWithRetry(
            `https://packages.ecosyste.ms/api/v1/registries/npmjs.org/packages/${targetPkg}/dependent_packages?per_page=100&page=${page}&sort=downloads&order=desc`
          )
          if (!ecoRes.ok) {
            yield* Console.warn(
              `[discover] ecosyste.ms dependents for "${targetPkg}" failed at page=${page} (HTTP ${ecoRes.status})`
            )
            break
          }
          const ecoOpt = yield* Schema.decodeUnknownEffect(EcosysteMsDependentsSchema)(ecoRes.data).pipe(
            Effect.asSome,
            Effect.orElseSucceed((): Option.Option<typeof EcosysteMsDependentsSchema.Type> => Option.none())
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

      const skippedNote = skippedOldSearchHits > 0 ? `, skipped ${skippedOldSearchHits} pre-cutoff hits` : ""
      yield* Console.log(
        `[discover] Found ${names.size} unique candidate packages (incl. ${knownPackages.length} previously known${skippedNote})`
      )
      return Array.fromIterable(names)
    })

    /**
     * Fast `/latest` manifest check with polite pacing and a 404 fallback to the abbreviated
     * packument for beta-only packages that lack a `latest` dist-tag.
     */
    const fetchLatestManifest = Effect.fn("Npm.fetchLatestManifest")(function*(
      name: string
    ): Effect.fn.Return<LatestManifestResult> {
      const res = yield* fetchJsonWithRetry(`https://registry.npmjs.org/${name}/latest`)
      let docOpt: Option.Option<NpmVersionDoc> = Option.none()
      if (res.ok) {
        docOpt = yield* Schema.decodeUnknownEffect(NpmVersionDocSchema)(res.data).pipe(
          Effect.asSome,
          Effect.orElseSucceed((): Option.Option<NpmVersionDoc> => Option.none())
        )
      }
      const needsAlternateTagCheck = (!res.ok && res.status === 404) ||
        (res.ok &&
          Option.isSome(docOpt) &&
          !hasEffectDependency(docOpt.value) &&
          /effect/i.test(name))
      if (needsAlternateTagCheck) {
        const abbrOpt = yield* fetchDecoded(
          `https://registry.npmjs.org/${name}`,
          NpmPackumentSchema,
          { Accept: "application/vnd.npm.install-v1+json" }
        )
        if (Option.isSome(abbrOpt)) {
          const altDoc = selectStage1ManifestFromPackument(abbrOpt.value)
          if (Option.isSome(altDoc) && (Option.isNone(docOpt) || hasEffectDependency(altDoc.value))) {
            docOpt = altDoc
          }
        }
      }
      return {
        ok: res.ok || Option.isSome(docOpt),
        status: res.ok || Option.isSome(docOpt) ? 200 : res.status,
        doc: docOpt
      }
    })

    /**
     * Polite full packument fetch (release cadence, provenance, metadata, publishers/maintainers).
     */
    const fetchPackument = Effect.fn("Npm.fetchPackument")(function*(
      name: string,
      nowMs: number,
      nowIso: string,
      selectVersion?: PackumentVersionSelector
    ): Effect.fn.Return<Option.Option<NpmPackumentSummary>> {
      const docOpt = yield* fetchDecoded(
        `https://registry.npmjs.org/${name}`,
        NpmPackumentSchema,
        undefined,
        15_000
      )
      if (Option.isNone(docOpt)) return Option.none()
      const doc = docOpt.value

      const tags = doc["dist-tags"] ?? {}
      const versions = doc.versions ?? {}
      const times = doc.time ?? {}
      const selectionInput = {
        distTags: tags,
        versions,
        time: times
      }
      const selectedOpt = (selectVersion ?? defaultSelectVersion)(selectionInput)
      if (Option.isNone(selectedOpt)) return Option.none()
      const { distTag, version: latestVer } = selectedOpt.value
      const v = versions[latestVer]
      if (v === undefined) return Option.none()

      const cutoff90d = nowMs - 90 * MS_PER_DAY
      const cutoff180d = nowMs - 180 * MS_PER_DAY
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
      const earlyPublishers: Array<string> = []
      for (const { ver } of Array.take(sortedVersions, 5)) {
        const verDoc = versions[ver]
        if (verDoc === undefined) continue
        const pubName = verDoc.npmUser?.name !== undefined ? String.trim(verDoc.npmUser.name) : ""
        if (pubName.length > 0) {
          earlyPublishers.push(pubName)
        }
      }

      const rawMaintainers = Array.filterMap(doc.maintainers ?? [], (m) => {
        const raw = typeof m === "string" ? m : m.name ?? ""
        const clean = String.trim(raw)
        return clean.length > 0 ? Result.succeed(clean) : Result.failVoid
      })

      const homepage = v.homepage ?? null
      const repositoryUrl = getRepoUrl(v.repository)
      const hasProvenance = v.dist?.attestations?.provenance !== undefined
      const allDepNames = [
        ...Record.keys(v.dependencies ?? {}),
        ...Record.keys(v.peerDependencies ?? {}),
        ...Record.keys(v.optionalDependencies ?? {})
      ]
      const npmDeprecated = typeof v.deprecated === "string"
        ? v.deprecated.length > 0
        : v.deprecated === true

      return Option.some({
        name,
        distTag,
        latestVersion: latestVer,
        latestDoc: v,
        description: v.description ?? "",
        keywords: Array.map(v.keywords ?? [], (k) => globalThis.String(k)),
        latestPublishedAt: times[latestVer] ?? times.modified ?? times.created ?? nowIso,
        createdAt: times.created ?? times[latestVer] ?? nowIso,
        versionCount: sortedVersions.length > 0 ? sortedVersions.length : Record.keys(versions).length,
        npmDeprecated,
        hasProvenance,
        releaseWeeksLast90d: Math.min(13, weeks90.size),
        totalReleaseWeeks: allWeeks.size,
        releaseMonthsLast180d: Math.min(6, months180.size),
        totalReleaseMonths: allMonths.size,
        homepage,
        repositoryUrl,
        license: getLicenseString(v.license),
        earlyPublishers,
        rawMaintainers,
        allDepNames,
        releases: collectReleases(selectionInput, latestVer, v)
      })
    })

    const fetchScopedDownload = Effect.fn("Npm.fetchScopedDownload")(function*(
      pkg: string,
      fallbackDownloads: ReadonlyMap<string, number | null>
    ): Effect.fn.Return<readonly [string, number | null, number]> {
      const res = yield* fetchJsonWithRetry(
        `https://api.npmjs.org/downloads/point/last-week/${pkg}`,
        undefined,
        12_000,
        1
      )
      if (res.ok) {
        const decoded = yield* Schema.decodeUnknownEffect(NpmSingleDownloadSchema)(res.data).pipe(
          Effect.orElseSucceed(() => ({ downloads: 0 }))
        )
        return [pkg, decoded.downloads ?? 0, 200] as const
      }
      if (res.status === 404) {
        return [pkg, 0, 404] as const
      }
      return [pkg, fallbackDownloads.get(pkg) ?? null, res.status] as const
    })

    /**
     * Fetch last-week download counts (bulk endpoint for unscoped packages, polite
     * per-package requests with prior fallback for scoped packages).
     */
    const fetchWeeklyDownloads = Effect.fn("Npm.fetchWeeklyDownloads")(function*(
      packageNames: ReadonlyArray<string>,
      fallbackDownloads: ReadonlyMap<string, number | null>
    ): Effect.fn.Return<ReadonlyMap<string, number | null>> {
      const downloads = new Map<string, number | null>()
      const unscoped = Array.filter(packageNames, (n) => !String.startsWith("@")(n))
      const scoped = Array.filter(packageNames, (n) => String.startsWith("@")(n))
      yield* Console.log(
        `[stage3] Fetching weekly downloads for ${packageNames.length} packages (${unscoped.length} unscoped bulk, ${scoped.length} scoped)...`
      )

      for (const chunk of Array.chunksOf(unscoped, 100)) {
        const joined = Array.join(chunk, ",")
        if (chunk.length === 1) {
          const singleOpt = yield* fetchDecoded(
            `https://api.npmjs.org/downloads/point/last-week/${joined}`,
            NpmSingleDownloadSchema
          )
          const pkgName = Option.getOrUndefined(Array.head(chunk))
          if (pkgName !== undefined) {
            downloads.set(
              pkgName,
              Option.isSome(singleOpt)
                ? singleOpt.value.downloads ?? 0
                : fallbackDownloads.get(pkgName) ?? null
            )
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
          } else {
            for (const pkg of chunk) {
              downloads.set(pkg, fallbackDownloads.get(pkg) ?? null)
            }
          }
        }
      }

      let scopedChecked = 0
      let scopedRateLimited = 0
      let consecutive429 = 0
      let circuitTripped = false
      for (const pkg of scoped) {
        if (circuitTripped) {
          downloads.set(pkg, fallbackDownloads.get(pkg) ?? null)
          continue
        }
        const [, count, status] = yield* fetchScopedDownload(pkg, fallbackDownloads)
        downloads.set(pkg, count)
        scopedChecked += 1
        if (status === 429) {
          scopedRateLimited += 1
          consecutive429 += 1
          if (consecutive429 >= 5) {
            circuitTripped = true
            const remaining = scoped.length - scopedChecked
            yield* Console.warn(
              `[stage3] Stopping remaining ${remaining} scoped download requests after ${consecutive429} consecutive HTTP 429s (using prior fallbacks)`
            )
          }
        } else {
          consecutive429 = 0
        }
        if (scopedChecked % 100 === 0) {
          yield* Console.log(
            `[stage3] Fetched ${scopedChecked}/${scoped.length} scoped downloads (${scopedRateLimited} HTTP 429)`
          )
        }
      }
      if (scopedRateLimited > 0 && !circuitTripped) {
        yield* Console.warn(
          `[stage3] ${scopedRateLimited}/${scoped.length} scoped download requests hit HTTP 429 (fell back to prior counts)`
        )
      }

      return downloads
    })

    return {
      fetchEffectTimeline,
      discoverPackageNames,
      fetchLatestManifest,
      fetchPackument,
      fetchWeeklyDownloads
    } as const
  })
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(
    Layer.provide(RateLimiter.layer.pipe(Layer.provide(RateLimiter.layerStoreMemory)))
  )
}
