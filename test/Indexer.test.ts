import { describe, expect, test } from "bun:test"
import { Array, Context, Effect, Option, Schema } from "effect"
import { GitHub, type GitHubRepositorySnapshot } from "../src/GitHub.ts"
import { collectIndexDocument, type IndexDocument, IndexDocumentSchema } from "../src/Indexer.ts"
import { type EffectTimeline, Npm, type NpmPackumentSummary, type NpmVersionDoc } from "../src/Npm.ts"

const TIMELINE: EffectTimeline = {
  latestV4: "4.2.1",
  latestV3: "3.22.6",
  v4GaDate: "2026-10-01T00:00:00.000Z",
  v4BetaStartDate: "2026-02-18T00:00:00.000Z",
  v3GaDate: "2024-04-16T00:00:00.000Z",
  v4Minors: [
    { minor: "4.0", date: "2026-10-01T00:00:00.000Z" },
    { minor: "4.1", date: "2026-11-01T00:00:00.000Z" },
    { minor: "4.2", date: "2026-12-01T00:00:00.000Z" }
  ]
}

describe("collectIndexDocument", () => {
  test("assembles packages, computes external dependents, and preserves transient-failure fallbacks", () => {
    const libDoc: NpmVersionDoc = {
      name: "effect-lib",
      description: "Core library for Effect",
      peerDependencies: { effect: "^4.0.0" }
    }
    const consumerDoc: NpmVersionDoc = {
      name: "@other/effect-consumer",
      description: "Consumer library for Effect",
      peerDependencies: { effect: "^4.0.0", "effect-lib": "^1.0.0" }
    }

    const hydratedByName = new Map<string, NpmPackumentSummary>([
      [
        "effect-lib",
        {
          name: "effect-lib",
          distTag: "latest",
          latestVersion: "1.2.0",
          latestDoc: libDoc,
          description: "Core library for Effect",
          keywords: ["effect"],
          latestPublishedAt: "2026-12-01T00:00:00.000Z",
          createdAt: "2026-01-01T00:00:00.000Z",
          versionCount: 5,
          npmDeprecated: false,
          hasProvenance: true,
          releaseWeeksLast90d: 3,
          totalReleaseWeeks: 5,
          releaseMonthsLast180d: 3,
          totalReleaseMonths: 5,
          homepage: "https://effect-lib.dev",
          repositoryUrl: "https://github.com/acme/effect-lib",
          license: "MIT",
          earlyPublishers: ["alice"],
          rawMaintainers: ["alice", "dependabot[bot]"],
          allDepNames: ["effect"],
          releaseMetadata: {
            distTags: { latest: "1.2.0" },
            releases: { "1.2.0": { peerDependencies: { effect: "^4.0.0" } } }
          }
        }
      ],
      [
        "@other/effect-consumer",
        {
          name: "@other/effect-consumer",
          distTag: "beta",
          latestVersion: "0.5.0-beta.2",
          latestDoc: consumerDoc,
          description: "Consumer library for Effect",
          keywords: ["effect"],
          latestPublishedAt: "2026-12-05T00:00:00.000Z",
          createdAt: "2026-11-01T00:00:00.000Z",
          versionCount: 2,
          npmDeprecated: false,
          hasProvenance: true,
          releaseWeeksLast90d: 2,
          totalReleaseWeeks: 2,
          releaseMonthsLast180d: 2,
          totalReleaseMonths: 2,
          homepage: null,
          repositoryUrl: "https://github.com/other/effect-consumer",
          license: "MIT",
          earlyPublishers: ["bob"],
          rawMaintainers: ["bob"],
          allDepNames: ["effect", "effect-lib"],
          releaseMetadata: {
            distTags: { beta: "0.5.0-beta.2" },
            releases: { "0.5.0-beta.2": { peerDependencies: { effect: "^4.0.0", "effect-lib": "^1.0.0" } } }
          }
        }
      ]
    ])

    const previousDoc: IndexDocument = {
      generatedAt: "2026-12-01T00:00:00.000Z",
      effectContext: {
        latestV4: "4.2.1",
        latestV3: "3.22.6",
        v4GaDate: "2026-10-01T00:00:00.000Z"
      },
      packages: [
        {
          name: "flaky-pkg",
          latestVersion: "1.0.0",
          description: "Previously indexed package hitting transient npm 503",
          keywords: ["effect"],
          latestPublishedAt: "2026-11-20T00:00:00.000Z",
          createdAt: "2026-05-01T00:00:00.000Z",
          ageDays: 200,
          daysSincePublish: 10,
          versionCount: 3,
          role: "built_for_effect",
          effectDepKind: "peer",
          effectRange: "^4.0.0",
          effectTarget: "v4",
          satisfiesLatestV4: true,
          satisfiesLatestV3: false,
          effectMinorsBehindV4: 0,
          health: "active",
          healthReasons: ["recent_activity_10d"],
          npmDeprecated: false,
          hasProvenance: true,
          weeklyDownloads: 250,
          releaseWeeksLast90d: 2,
          totalReleaseWeeks: 3,
          releaseMonthsLast180d: 2,
          totalReleaseMonths: 3,
          survivedV4Migration: true,
          ecosystemDependents: 0,
          repoOwnershipMismatch: false,
          homepage: null,
          repositoryUrl: null,
          license: "MIT",
          authorKey: "npm:carol",
          github: null,
          releaseMetadata: {
            distTags: { latest: "1.0.0" },
            releases: { "1.0.0": { peerDependencies: { effect: "^4.0.0" } } }
          }
        }
      ]
    }

    const stubNpm = Npm.of({
      fetchEffectTimeline: () => Effect.succeed(TIMELINE),
      discoverPackageNames: (known) => Effect.succeed(["effect-lib", "@other/effect-consumer", "noise-pkg", ...known]),
      fetchLatestManifest: (name) => {
        if (name === "effect-lib") return Effect.succeed({ ok: true, status: 200, doc: Option.some(libDoc) })
        if (name === "@other/effect-consumer") {
          return Effect.succeed({ ok: true, status: 200, doc: Option.some(consumerDoc) })
        }
        if (name === "noise-pkg") {
          return Effect.succeed({ ok: true, status: 200, doc: Option.some({ name: "noise-pkg" }) })
        }
        return Effect.succeed({ ok: false, status: 503, doc: Option.none() })
      },
      fetchPackument: (name) => Effect.succeed(Option.fromUndefinedOr(hydratedByName.get(name))),
      fetchWeeklyDownloads: () =>
        Effect.succeed(new Map<string, number | null>([["effect-lib", 1200], ["@other/effect-consumer", 300]]))
    })

    const stubGitHub = GitHub.of({
      fetchReadmes: () => Effect.succeed(new Map<string, string>()),
      fetchRepositories: () =>
        Effect.succeed(
          new Map<string, GitHubRepositorySnapshot>([
            [
              "acme/effect-lib",
              {
                metrics: {
                  repo: "acme/effect-lib",
                  description: "Core library for Effect",
                  archived: false,
                  stars: 150,
                  forks: 12,
                  homepageUrl: "https://effect-lib.dev",
                  pushedAt: "2026-12-08T00:00:00.000Z",
                  daysSincePush: 4,
                  createdAt: "2026-01-01T00:00:00.000Z",
                  repoAgeDays: 345,
                  commitsLast90d: 18,
                  activeWeeksLast90d: 6
                },
                extPrUserLogins: ["external-dev", "alice", "dependabot[bot]"],
                extIssueUserLogins: ["issue-reporter"],
                commitAuthorLogins: ["alice", "alice", "alice"]
              }
            ]
          ])
        )
    })

    const services = Context.make(Npm, stubNpm).pipe(Context.add(GitHub, stubGitHub))

    const program = Effect.gen(function*() {
      const collected = yield* collectIndexDocument({ previousDoc }).pipe(Effect.provide(services))
      const codec = Schema.fromJsonString(IndexDocumentSchema)
      const encoded = yield* Schema.encodeEffect(codec)(collected)
      const doc = yield* Schema.decodeEffect(codec)(encoded)
      expect(Array.map(doc.packages, (p) => p.name)).toEqual([
        "@other/effect-consumer",
        "effect-lib",
        "flaky-pkg"
      ])
      const byName = new Map(Array.map(doc.packages, (p) => [p.name, p] as const))

      expect(byName.has("noise-pkg")).toBe(false)
      expect(byName.get("flaky-pkg")).toEqual(previousDoc.packages[0])

      const lib = byName.get("effect-lib")
      expect(lib?.distTag).toBeUndefined()
      expect(lib?.weeklyDownloads).toBe(1200)
      expect(lib?.ecosystemDependents).toBe(1)
      expect(lib?.survivedV4Migration).toBe(true)
      expect(lib?.github?.stars).toBe(150)
      expect(lib?.github?.externalPrContributors).toBe(1)
      expect(lib?.github?.externalIssueAuthors).toBe(1)

      const consumer = byName.get("@other/effect-consumer")
      expect(consumer?.distTag).toBe("beta")
      expect(consumer?.weeklyDownloads).toBe(300)
      expect(consumer?.survivedV4Migration).toBe(false)
      expect(consumer?.releaseMetadata).toEqual(hydratedByName.get("@other/effect-consumer")?.releaseMetadata)

      const legacy = yield* Schema.decodeEffect(IndexDocumentSchema)({
        ...collected,
        packages: Array.map(collected.packages, ({ releaseMetadata: _releaseMetadata, ...pkg }) => pkg)
      })
      expect(legacy.packages[0]?.releaseMetadata).toBeUndefined()
    })

    return Effect.runPromise(program)
  })
})
