/* oxlint-disable effecttsgo/experimental-api-usage */
import { describe, expect, test } from "bun:test"
import { Effect, Layer, Option, Record, Schema, Stream, String } from "effect"
import { GraphQLProtocol } from "effect/graphql"
import { extractGithubRepo, GitHub, GitHubToken } from "../src/GitHub.ts"

const StringVarsSchema = Schema.Record(Schema.String, Schema.String)

describe("extractGithubRepo", () => {
  test("extracts owner/repo and skips official Effect-TS org", () => {
    expect(extractGithubRepo("git+https://github.com/acme/effect-lib.git", null)).toBe("acme/effect-lib")
    expect(extractGithubRepo("https://github.com/Effect-TS/effect", null)).toBeNull()
  })
})

describe("GitHub service", () => {
  test("batches concurrent repo queries via aliased GraphQL, sets auth headers, and isolates per-repo errors", () => {
    const requests: Array<GraphQLProtocol.GraphQLRequest> = []

    const ScriptedProtocol = Layer.succeed(GraphQLProtocol.GraphQLProtocol, {
      execute: Effect.fn("scriptedExecute")(function*(request) {
        requests.push(request)
        const vars = yield* Schema.decodeUnknownEffect(StringVarsSchema)(request.variables).pipe(
          Effect.orElseSucceed((): Readonly<Record<string, string>> => ({}))
        )
        const data: Record<string, unknown> = {}
        const errors: Array<{ readonly message: string; readonly path: ReadonlyArray<string> }> = []

        for (const [key, owner] of Record.toEntries(vars)) {
          const matchOpt = String.match(/^(_\d+_)owner$/)(key)
          if (Option.isNone(matchOpt)) continue
          const prefix = matchOpt.value[1]
          if (prefix === undefined) continue
          const name = vars[`${prefix}name`] ?? ""
          const fieldKey = `${prefix}repository`

          if (name === "missing") {
            data[fieldKey] = null
            errors.push({ message: "Could not resolve to a Repository", path: [fieldKey] })
            continue
          }

          data[fieldKey] = {
            nameWithOwner: `${owner}/${name}`,
            description: `Description for ${name}`,
            isArchived: false,
            stargazerCount: 42,
            forkCount: 5,
            homepageUrl: "https://example.com",
            createdAt: "2025-01-01T00:00:00.000Z",
            pushedAt: "2026-12-01T00:00:00.000Z",
            defaultBranchRef: {
              target: {
                history: {
                  totalCount: 3,
                  nodes: [
                    { committedDate: "2026-11-20T00:00:00.000Z", author: { user: { login: "alice" } } },
                    { committedDate: "2026-12-01T00:00:00.000Z", author: { user: { login: "alice" } } }
                  ]
                }
              }
            },
            pullRequests: {
              nodes: [
                { authorAssociation: "CONTRIBUTOR", author: { __typename: "User", login: "ExternalDev" } },
                { authorAssociation: "OWNER", author: { __typename: "User", login: "alice" } }
              ]
            },
            issues: {
              nodes: [
                { authorAssociation: "NONE", author: { __typename: "User", login: "IssueUser" } }
              ]
            }
          }
        }

        return {
          body: errors.length > 0 ? { data, errors } : { data }
        }
      }),
      subscribe: () => Stream.empty
    })

    const StubToken = Layer.succeed(GitHubToken, {
      get: Effect.succeedSome("test-token")
    })

    const TestGitHubLayer = GitHub.layerFromProtocol.pipe(
      Layer.provide(Layer.merge(ScriptedProtocol, StubToken))
    )

    const nowIso = "2026-12-12T00:00:00.000Z"
    const nowMs = Date.parse(nowIso)

    const program = Effect.gen(function*() {
      const github = yield* GitHub
      const result = yield* github.fetchRepositories(
        ["acme/effect-a", "acme/missing", "acme/effect-b"],
        nowMs,
        nowIso
      )

      // All 3 repos batched into a single aliased GraphQL call
      expect(requests.length).toBe(1)
      expect(requests[0]?.headers.authorization).toBe("Bearer test-token")
      expect(requests[0]?.headers["user-agent"]).toBe("effect-universe-indexer")

      // Missing repo fails only its slice; valid repos succeed
      expect(result.has("acme/missing")).toBe(false)
      const a = result.get("acme/effect-a")
      expect(a?.metrics.repo).toBe("acme/effect-a")
      expect(a?.metrics.stars).toBe(42)
      expect(a?.metrics.commitsLast90d).toBe(3)
      expect(a?.metrics.activeWeeksLast90d).toBe(2)
      expect(a?.extPrUserLogins).toEqual(["externaldev"])
      expect(a?.extIssueUserLogins).toEqual(["issueuser"])
      expect(a?.commitAuthorLogins).toEqual(["alice", "alice"])
      expect(result.get("acme/effect-b")?.metrics.repo).toBe("acme/effect-b")
    })

    return Effect.runPromise(program.pipe(Effect.provide(TestGitHubLayer)))
  })

  test("skips GraphQL calls cleanly when no GitHub token is available", () => {
    let executed = 0
    const ScriptedProtocol = Layer.succeed(GraphQLProtocol.GraphQLProtocol, {
      execute: () => {
        executed += 1
        return Effect.succeed({ body: { data: {} } })
      },
      subscribe: () => Stream.empty
    })
    const EmptyToken = Layer.succeed(GitHubToken, {
      get: Effect.succeedNone
    })
    const TestGitHubLayer = GitHub.layerFromProtocol.pipe(
      Layer.provide(Layer.merge(ScriptedProtocol, EmptyToken))
    )

    const program = Effect.gen(function*() {
      const github = yield* GitHub
      const result = yield* github.fetchRepositories(
        ["acme/effect-a"],
        Date.parse("2026-12-12T00:00:00.000Z"),
        "2026-12-12T00:00:00.000Z"
      )
      expect(result.size).toBe(0)
      expect(executed).toBe(0)
    })

    return Effect.runPromise(program.pipe(Effect.provide(TestGitHubLayer)))
  })
})
