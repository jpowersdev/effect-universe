import { describe, expect, test } from "bun:test"
import { Array, Effect, Layer, Option, Order, Record, Schema, String } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"
import { selectPackumentVersion } from "../src/Analysis.ts"
import { type EffectTimeline, Npm, NpmReleasesSchema, selectStage1ManifestFromPackument } from "../src/Npm.ts"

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

describe("Npm service", () => {
  test("discoverPackageNames retries 429s, queries ecosyste.ms sorted by downloads, and filters core packages", () => {
    const requestedUrls: Array<string> = []
    let search429Count = 0

    const mockClient = HttpClient.make((request) => {
      requestedUrls.push(request.url)

      if (String.includes("/-/v1/search")(request.url)) {
        if (String.includes("text=effect&")(request.url) && search429Count === 0) {
          search429Count += 1
          return Effect.succeed(
            HttpClientResponse.fromWeb(
              request,
              new Response(null, { status: 429, headers: { "retry-after": "0" } })
            )
          )
        }
        if (String.includes("text=keywords%3Aeffect-ts")(request.url)) {
          return Effect.succeed(
            HttpClientResponse.fromWeb(
              request,
              Response.json({
                objects: [
                  { package: { name: "effect", date: "2026-12-01T00:00:00.000Z" } },
                  { package: { name: "@effect/platform", date: "2026-12-01T00:00:00.000Z" } },
                  { package: { name: "effect-tagged", date: "2026-11-15T00:00:00.000Z" } },
                  { package: { name: "ancient-css-effect", date: "2021-05-01T00:00:00.000Z" } }
                ]
              })
            )
          )
        }
        if (String.includes("text=effect&")(request.url)) {
          return Effect.succeed(
            HttpClientResponse.fromWeb(
              request,
              Response.json({
                objects: [{ package: { name: "@just-be/effect-typed-id" } }]
              })
            )
          )
        }
        return Effect.succeed(
          HttpClientResponse.fromWeb(request, Response.json({ objects: [] }))
        )
      }

      if (String.includes("packages.ecosyste.ms")(request.url)) {
        return Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            Response.json([{ name: "eco-dep-lib" }, { name: "@effect/sql" }])
          )
        )
      }

      return Effect.succeed(HttpClientResponse.fromWeb(request, new Response(null, { status: 404 })))
    })

    const TestNpmLayer = Npm.layer.pipe(Layer.provide(Layer.succeed(HttpClient.HttpClient, mockClient)))

    const program = Effect.gen(function*() {
      const npm = yield* Npm
      const names = yield* npm.discoverPackageNames(["known-lib"], {
        searchPageDelayMs: 0,
        minPublishedAt: TIMELINE.v4BetaStartDate
      })
      expect(Array.sort(names, Order.String)).toEqual([
        "@just-be/effect-typed-id",
        "eco-dep-lib",
        "effect-tagged",
        "known-lib"
      ])

      const ecoUrls = Array.filter(requestedUrls, String.includes("packages.ecosyste.ms"))
      expect(ecoUrls.length).toBeGreaterThan(0)
      expect(Array.every(ecoUrls, String.includes("sort=downloads&order=desc"))).toBe(true)
      expect(Array.some(requestedUrls, String.includes("text=effect-ts&"))).toBe(false)
    })

    return Effect.runPromise(program.pipe(Effect.provide(TestNpmLayer)))
  })

  test("fetchPackument applies custom dist-tag selector and hydrates promoted version metadata", () => {
    const mockClient = HttpClient.make((request) =>
      Effect.succeed(
        HttpClientResponse.fromWeb(
          request,
          Response.json({
            "dist-tags": {
              latest: "0.1.0-beta.1",
              beta: "0.1.0-beta.50",
              rc: "0.1.0-rc.1"
            },
            time: {
              created: "2026-09-01T00:00:00.000Z",
              modified: "2026-12-05T00:00:00.000Z",
              "0.1.0-beta.1": "2026-09-11T00:00:00.000Z",
              "0.1.0-beta.50": "2026-12-05T00:00:00.000Z"
            },
            maintainers: [{ name: "alice" }],
            versions: {
              "0.1.0-rc.1": { deprecated: true },
              "0.1.0-beta.1": {
                name: "@yielded/auth",
                description: "Old RC release",
                deprecated: "Use the beta channel",
                peerDependencies: { effect: "^4.0.0-rc.112" }
              },
              "0.1.0-beta.50": {
                name: "@yielded/auth",
                description: "Active v4 GA beta release",
                dependencies: { zod: "^4.0.0", arctic: "^3.0.0" },
                peerDependencies: { effect: "^4.1.4" },
                peerDependenciesMeta: { effect: { optional: true } },
                optionalDependencies: { fsevents: "^2.3.3" },
                gitHead: "0123456789abcdef0123456789abcdef01234567",
                dist: {
                  attestations: {
                    url: "https://registry.npmjs.org/-/npm/v1/attestations/@yielded%2fauth@0.1.0-beta.50"
                  }
                },
                repository: { url: "https://github.com/yielded-dev/auth" }
              }
            }
          })
        )
      )
    )

    const TestNpmLayer = Npm.layer.pipe(Layer.provide(Layer.succeed(HttpClient.HttpClient, mockClient)))
    const nowIso = "2026-12-12T00:00:00.000Z"
    const nowMs = Date.parse(nowIso)

    const program = Effect.gen(function*() {
      const npm = yield* Npm
      const summaryOpt = yield* npm.fetchPackument(
        "@yielded/auth",
        nowMs,
        nowIso,
        (input) => selectPackumentVersion(input, TIMELINE, nowMs)
      )
      expect(Option.isSome(summaryOpt)).toBe(true)
      if (Option.isSome(summaryOpt)) {
        expect(summaryOpt.value.distTag).toBe("beta")
        expect(summaryOpt.value.latestVersion).toBe("0.1.0-beta.50")
        expect(summaryOpt.value.latestPublishedAt).toBe("2026-12-05T00:00:00.000Z")
        expect(summaryOpt.value.description).toBe("Active v4 GA beta release")
        const { releases } = summaryOpt.value
        expect(releases["0.1.0-beta.1"]?.deprecated).toBe(true)
        expect(releases["0.1.0-rc.1"]?.deprecated).toBe(true)
        expect(releases["0.1.0-beta.50"]).toMatchObject({
          deprecated: false,
          dependencies: { arctic: "^3.0.0", zod: "^4.0.0" },
          optionalDependencies: { fsevents: "^2.3.3" },
          optionalPeers: ["effect"],
          gitHead: "0123456789abcdef0123456789abcdef01234567",
          attestationUrl: "https://registry.npmjs.org/-/npm/v1/attestations/@yielded%2fauth@0.1.0-beta.50"
        })
        expect(Record.keys(releases["0.1.0-beta.50"]?.dependencies ?? {})).toEqual(["arctic", "zod"])
      }
    })

    return Effect.runPromise(program.pipe(Effect.provide(TestNpmLayer)))
  })

  test("retains the NATS latest and beta peer requirements from one Stage 2 response", () => {
    const name = "@effect-messaging/nats"
    const repository = { url: "https://github.com/spiko-tech/effect-messaging.git", directory: "packages/nats" }
    const requestedUrls: Array<string> = []
    const mockClient = HttpClient.make((request) => {
      requestedUrls.push(request.url)
      return Effect.succeed(HttpClientResponse.fromWeb(
        request,
        Response.json({
          "dist-tags": { latest: "0.7.6", beta: "1.0.0-beta.1", next: "1.0.0-beta.1", canary: "1.0.0-dev.1" },
          time: { "0.7.6": "2026-06-03T09:52:25.129Z", "1.0.0-beta.1": "2026-10-29T08:40:08.499Z" },
          versions: {
            "1.0.0-dev.1": { name },
            "1.0.0-beta.1": {
              name,
              repository,
              dependencies: {},
              peerDependencies: { effect: "^4.0.2", "@effect-messaging/core": "^1.0.0-beta.1" }
            },
            "0.7.6": {
              name,
              repository,
              peerDependencies: { effect: "^3.19.19", "@effect-messaging/core": "^0.2.43" }
            }
          }
        })
      ))
    })
    const layer = Npm.layer.pipe(Layer.provide(Layer.succeed(HttpClient.HttpClient, mockClient)))
    const now = "2026-12-14T20:46:42.908Z"
    const program = Effect.gen(function*() {
      const npm = yield* Npm
      const summary = yield* npm.fetchPackument(
        name,
        Date.parse(now),
        now,
        (input) => selectPackumentVersion(input, TIMELINE, Date.parse(now))
      )
      const pkg = Option.getOrThrow(summary)
      const json = yield* Schema.encodeEffect(Schema.fromJsonString(NpmReleasesSchema))(pkg.releases)
      const encoded = yield* Schema.decodeEffect(Schema.fromJsonString(Schema.Unknown))(json)
      expect(requestedUrls).toEqual([`https://registry.npmjs.org/${name}`])
      expect(pkg.latestVersion).toBe("1.0.0-beta.1")
      expect(encoded).toEqual({
        "0.7.6": {
          distTags: ["latest"],
          publishedAt: "2026-06-03T09:52:25.129Z",
          repositoryUrl: repository.url,
          repositoryDirectory: repository.directory,
          deprecated: false,
          peerDependencies: { "@effect-messaging/core": "^0.2.43", effect: "^3.19.19" }
        },
        "1.0.0-beta.1": {
          distTags: ["beta", "next"],
          publishedAt: "2026-10-29T08:40:08.499Z",
          repositoryUrl: repository.url,
          repositoryDirectory: repository.directory,
          deprecated: false,
          peerDependencies: { "@effect-messaging/core": "^1.0.0-beta.1", effect: "^4.0.2" }
        }
      })
    })

    return Effect.runPromise(program.pipe(Effect.provide(layer)))
  })

  test("stores an untagged selected release and omits blank release metadata", () => {
    const mockClient = HttpClient.make((request) =>
      Effect.succeed(HttpClientResponse.fromWeb(
        request,
        Response.json({
          time: { "1.0.0": "" },
          versions: {
            "1.0.0": {
              repository: { url: "", directory: "" },
              gitHead: " ",
              dist: { attestations: { url: "" } },
              deprecated: " ",
              dependencies: { "example-runtime": "" },
              peerDependencies: { effect: "^4.0.0" }
            }
          }
        })
      ))
    )
    const layer = Npm.layer.pipe(Layer.provide(Layer.succeed(HttpClient.HttpClient, mockClient)))
    const now = "2026-12-14T20:46:42.908Z"
    const program = Effect.gen(function*() {
      const npm = yield* Npm
      const summary = yield* npm.fetchPackument("effect-example", Date.parse(now), now)
      const pkg = Option.getOrThrow(summary)
      const json = yield* Schema.encodeEffect(Schema.fromJsonString(NpmReleasesSchema))(pkg.releases)
      const encoded = yield* Schema.decodeEffect(Schema.fromJsonString(Schema.Unknown))(json)
      expect(pkg.latestVersion).toBe("1.0.0")
      expect(pkg.npmDeprecated).toBe(false)
      expect(encoded).toEqual({
        "1.0.0": { deprecated: false, dependencies: { "example-runtime": "" }, peerDependencies: { effect: "^4.0.0" } }
      })
    })

    return Effect.runPromise(program.pipe(Effect.provide(layer)))
  })

  test("selectStage1ManifestFromPackument prefers non-latest dist-tag declaring an Effect dependency", () => {
    const picked = selectStage1ManifestFromPackument({
      "dist-tags": { latest: "1.0.0", next: "2.0.0-next.1" },
      versions: {
        "1.0.0": { name: "effect-migrating-lib", dependencies: {} },
        "2.0.0-next.1": {
          name: "effect-migrating-lib",
          peerDependencies: { effect: "^4.0.0" }
        }
      }
    })
    expect(Option.isSome(picked)).toBe(true)
    if (Option.isSome(picked)) {
      expect(picked.value.peerDependencies?.effect).toBe("^4.0.0")
    }
  })
})
