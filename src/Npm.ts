import {
  Array,
  Clock,
  Console,
  Context,
  DateTime,
  Duration,
  Effect,
  Layer,
  Number,
  Option,
  Order,
  Record,
  Result,
  Schema,
  String
} from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import semver from "semver"

const MS_PER_DAY = 86_400_000
const MS_PER_WEEK = 7 * MS_PER_DAY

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
  Schema.Struct({ url: Schema.optional(Schema.String) })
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
export type NpmVersionDoc = typeof NpmVersionDocSchema.Type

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

const getRateLimitHost = (url: string): string | null => {
  if (String.includes("registry.npmjs.org")(url)) return "registry.npmjs.org"
  if (String.includes("api.npmjs.org")(url)) return "api.npmjs.org"
  return null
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

export class Npm extends Context.Service<Npm>()("effect-universe/Npm", {
  make: Effect.gen(function*() {
    const client = yield* HttpClient.HttpClient
    const cooldownUntilByHost = new Map<string, number>()
    const nextSlotByHost = new Map<string, number>()
    const minIntervalByHost = new Map<string, number>([
      ["registry.npmjs.org", 200],
      ["api.npmjs.org", 300]
    ])

    const waitForHostSlot = Effect.fn("Npm.waitForHostSlot")(function*(host: string) {
      const nowMs = yield* Clock.currentTimeMillis
      const cooldownUntil = cooldownUntilByHost.get(host) ?? 0
      const nextSlot = nextSlotByHost.get(host) ?? 0
      const interval = minIntervalByHost.get(host) ?? 0
      const scheduled = Math.max(nowMs, cooldownUntil, nextSlot)
      nextSlotByHost.set(host, scheduled + interval)
      if (scheduled > nowMs) {
        yield* Effect.sleep(Duration.millis(scheduled - nowMs))
      }
    })

    const fetchJsonWithRetry = Effect.fn("Npm.fetchJsonWithRetry")(function*(
      url: string,
      headers?: Readonly<Record<string, string>>,
      timeoutMs = 12_000,
      maxRetries = 2,
      maxRetryWaitMs = 10_000
    ): Effect.fn.Return<FetchResult> {
      const rateLimitHost = getRateLimitHost(url)
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        if (rateLimitHost !== null) {
          yield* waitForHostSlot(rateLimitHost)
        }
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
          const retryHeader = res.value.headers["retry-after"]
          const retryAfterOpt = retryHeader !== undefined ? Number.parse(retryHeader) : Option.none()
          const hasRetryAfter = Option.isSome(retryAfterOpt) && retryAfterOpt.value > 0
          const waitCapMs = status === 429 && hasRetryAfter
            ? Math.max(maxRetryWaitMs, 60_000)
            : maxRetryWaitMs
          const waitMs = hasRetryAfter
            ? Math.min(waitCapMs, retryAfterOpt.value * 1000)
            : status === 429 && rateLimitHost === "api.npmjs.org"
            ? Math.min(maxRetryWaitMs, 15_000 * (attempt + 1))
            : Math.min(maxRetryWaitMs, 1_200 * 2 ** attempt)

          if (status === 429 && rateLimitHost !== null) {
            const nowMs = yield* Clock.currentTimeMillis
            const targetCooldown = nowMs + waitMs
            const prevCooldown = cooldownUntilByHost.get(rateLimitHost) ?? 0
            if (targetCooldown > prevCooldown + 1_000) {
              cooldownUntilByHost.set(rateLimitHost, targetCooldown)
              const prevInterval = minIntervalByHost.get(rateLimitHost) ?? 200
              const nextInterval = Math.min(1_000, Math.round(prevInterval * 1.5))
              minIntervalByHost.set(rateLimitHost, nextInterval)
              const retryNote = hasRetryAfter ? `, Retry-After=${retryAfterOpt.value}s` : ""
              yield* Console.warn(
                `[npm] Rate limited on ${rateLimitHost} (HTTP 429${retryNote}); pausing requests for ${
                  Math.ceil(waitMs / 1000)
                }s (pacing now ${nextInterval}ms)`
              )
            }
          }

          if (attempt < maxRetries) {
            yield* Effect.sleep(Duration.millis(waitMs))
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
          const res = yield* fetchJsonWithRetry(url, undefined, 15_000, 5, 30_000)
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
      return {
        ok: res.ok,
        status: res.ok ? 200 : res.status,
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
      const selectedOpt = (selectVersion ?? defaultSelectVersion)({
        distTags: tags,
        versions,
        time: times
      })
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
        allDepNames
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
        1,
        15_000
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
  static readonly layer = Layer.effect(this, this.make)
}
