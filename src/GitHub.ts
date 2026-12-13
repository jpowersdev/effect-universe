/* oxlint-disable effecttsgo/experimental-api-usage */
import {
  Array,
  Config,
  Console,
  Context,
  DateTime,
  Duration,
  Effect,
  Layer,
  Option,
  Redacted,
  RequestResolver,
  Result,
  Schema,
  String
} from "effect"
import {
  GraphQL,
  GraphQLClient,
  GraphQLGroup,
  GraphQLMiddleware,
  GraphQLProtocol,
  GraphQLResolver
} from "effect/graphql"
import { Headers, HttpClient } from "effect/http"
import { RateLimiter } from "effect/persistence"
import { ChildProcess, ChildProcessSpawner } from "effect/process"

const MS_PER_DAY = 86_400_000
const MS_PER_WEEK = 7 * MS_PER_DAY
const GITHUB_GRAPHQL_URL = "https://api.github.com/graphql"

const INTERNAL_ASSOCIATIONS = new Set(["OWNER", "MEMBER", "COLLABORATOR"])

const optNull = <S extends Schema.Top>(s: S) => s.pipe(Schema.NullOr, Schema.optional)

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

const GhBlobSchema = Schema.Struct({
  text: optNull(Schema.String)
})

const GhReadmeRepoNodeSchema = Schema.Struct({
  readmeUpper: optNull(GhBlobSchema),
  readmeLower: optNull(GhBlobSchema)
})

export const RepositoryReadmeQuery = GraphQL.query("RepositoryReadme", {
  document: {
    variables: [
      { name: "owner", body: "String!" },
      { name: "name", body: "String!" }
    ],
    selections: [{
      name: "repository",
      body: [
        "(owner:$",
        "owner",
        ",name:$",
        "name",
        "){readmeUpper:object(expression:\"HEAD:README.md\"){... on Blob{text}} readmeLower:object(expression:\"HEAD:readme.md\"){... on Blob{text}}}"
      ]
    }],
    fragments: []
  },
  variables: {
    owner: Schema.String,
    name: Schema.String
  },
  result: Schema.Struct({
    repository: optNull(GhReadmeRepoNodeSchema)
  })
})

export const RepositoryQuery = GraphQL.query("Repository", {
  document: {
    variables: [
      { name: "owner", body: "String!" },
      { name: "name", body: "String!" },
      { name: "since", body: "GitTimestamp!" }
    ],
    selections: [{
      name: "repository",
      body: [
        "(owner:$",
        "owner",
        ",name:$",
        "name",
        "){nameWithOwner description isArchived stargazerCount forkCount homepageUrl createdAt pushedAt defaultBranchRef{target{... on Commit{history(since:$",
        "since",
        ",first:50){totalCount nodes{committedDate author{user{login}}}}}}} pullRequests(states:MERGED,first:40,orderBy:{field:UPDATED_AT,direction:DESC}){nodes{authorAssociation author{__typename login}}} issues(first:40,orderBy:{field:UPDATED_AT,direction:DESC}){nodes{authorAssociation author{__typename login}}}}"
      ]
    }],
    fragments: []
  },
  variables: {
    owner: Schema.String,
    name: Schema.String,
    since: Schema.String
  },
  result: Schema.Struct({
    repository: optNull(GhRepoNodeSchema)
  })
})

export interface GitHubRepositorySnapshot {
  readonly metrics: GitHubRepoMetrics
  readonly extPrUserLogins: ReadonlyArray<string>
  readonly extIssueUserLogins: ReadonlyArray<string>
  readonly commitAuthorLogins: ReadonlyArray<string>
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

const HTML_COMMENT_RE = /<!--[\s\S]*?-->/g
const HTML_PICTURE_RE = /<picture[\s\S]*?<\/picture>/gi
const HTML_TAG_STRIP_RE = /<[^>]+>/g
const BADGE_LINK_RE = /\[!\[[^\]]*\]\([^)]+\)\]\([^)]+\)/g
const MD_IMAGE_RE = /!\[[^\]]*\]\([^)]+\)/g
const MULTI_BLANK_RE = /\n{3,}/g

/**
 * Strip HTML banners, badge rows, and image noise from a README so the LLM receives
 * dense technical prose and code examples within a compact character budget.
 */
export function extractReadmeExcerpt(rawMarkdown: string, maxChars = 4500): string {
  const withoutComments = String.replace(HTML_COMMENT_RE, "")(rawMarkdown)
  const withoutPictures = String.replace(HTML_PICTURE_RE, "")(withoutComments)
  const withoutBadges = String.replace(BADGE_LINK_RE, "")(withoutPictures)
  const withoutImages = String.replace(MD_IMAGE_RE, "")(withoutBadges)
  const withoutHtml = String.replace(HTML_TAG_STRIP_RE, "")(withoutImages)
  const normalized = String.trim(
    String.replace(MULTI_BLANK_RE, "\n\n")(String.replace(/\r\n/g, "\n")(withoutHtml))
  )
  return String.slice(0, maxChars)(normalized)
}

export function extractGitHubRepo(
  repositoryUrl: string | null,
  homepage: string | null
): string | null {
  const candidates: Array<string> = []
  if (repositoryUrl !== null) candidates.push(repositoryUrl)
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

function extractExternalUserLogins(
  nodes: ReadonlyArray<GhAuthorNode | null> | undefined
): Array<string> {
  if (nodes === undefined) return []
  const seen = new Set<string>()
  for (const item of nodes) {
    if (item === null) continue
    const author = item.author
    if (author === undefined || author === null) continue
    if (author.typeName !== "User") continue
    if (INTERNAL_ASSOCIATIONS.has(item.authorAssociation ?? "")) continue
    const login = String.toLowerCase(String.trim(author.login ?? ""))
    if (login.length === 0) continue
    seen.add(login)
  }
  return Array.fromIterable(seen)
}

/**
 * Lazy, cached GitHub token resolver (`GITHUB_TOKEN` -> `GH_TOKEN` -> `gh auth token`).
 * Deferred until first use so CLI commands that don't hit GitHub never spawn `gh`.
 */
export class GitHubToken extends Context.Service<GitHubToken>()("effect-universe/GitHub/GitHubToken", {
  make: Effect.gen(function*() {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner
    const resolve = Effect.fn("GitHubToken.resolve")(function*() {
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
      const cliOut = yield* spawner
        .string(ChildProcess.make("gh", ["auth", "token"]))
        .pipe(Effect.orElseSucceed(() => ""))
      const trimmed = String.trim(cliOut)
      return trimmed.length > 0 ? Option.some(trimmed) : Option.none()
    })

    const get = yield* Effect.cached(resolve())
    return { get } as const
  })
}) {
  static readonly layer = Layer.effect(this, this.make)
}

export class GitHubAuth extends GraphQLMiddleware.Service<GitHubAuth>()("effect-universe/GitHubAuth") {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function*() {
      const token = yield* GitHubToken
      return GraphQLMiddleware.mapRequest(
        Effect.fn("GitHubAuth.mapRequest")(function*(request) {
          const tokenOpt = yield* token.get
          const withUserAgent = Headers.set(request.headers, "user-agent", "effect-universe-indexer")
          return {
            ...request,
            headers: Option.match(tokenOpt, {
              onNone: () => withUserAgent,
              onSome: (t) => Headers.set(withUserAgent, "authorization", `Bearer ${t}`)
            })
          }
        })
      )
    })
  )
}

const GitHubGraphQLGroup = GraphQLGroup.make(RepositoryQuery, RepositoryReadmeQuery).middleware(GitHubAuth)

/**
 * GitHub GraphQL client backed by `effect/graphql`'s aliased request resolver
 * (batched in groups of 12 with per-repo error isolation).
 */
export class GitHub extends Context.Service<GitHub>()("effect-universe/GitHub", {
  make: Effect.gen(function*() {
    const token = yield* GitHubToken
    const client = yield* GraphQLClient.make(GitHubGraphQLGroup)
    const repositoryResolver = GraphQLResolver.aliased(client.Repository).pipe(
      RequestResolver.batchN(10)
    )
    const queryRepository = GraphQLResolver.request(repositoryResolver)
    const readmeResolver = GraphQLResolver.aliased(client.RepositoryReadme).pipe(
      RequestResolver.batchN(12)
    )
    const queryRepositoryReadme = GraphQLResolver.request(readmeResolver)

    const fetchRepository = Effect.fn("GitHub.fetchRepository")(function*(options: {
      readonly full: string
      readonly owner: string
      readonly name: string
      readonly since90dIso: string
      readonly nowMs: number
      readonly nowIso: string
    }): Effect.fn.Return<Option.Option<GitHubRepositorySnapshot>> {
      const resOpt = yield* queryRepository({
        owner: options.owner,
        name: options.name,
        since: options.since90dIso
      }).pipe(
        Effect.timeoutOption(Duration.seconds(30)),
        Effect.orElseSucceed((): Option.Option<typeof RepositoryQuery.result.Type> => Option.none())
      )
      if (Option.isNone(resOpt)) return Option.none()
      const node = resOpt.value.repository
      if (node === undefined || node === null) return Option.none()

      const history = node.defaultBranchRef?.target?.history
      const commitDates = Array.filterMap(history?.nodes ?? [], (n) =>
        n !== null && n.committedDate !== undefined
          ? Result.succeed(n.committedDate)
          : Result.failVoid)
      const commitAuthorLogins = Array.filterMap(history?.nodes ?? [], (n) => {
        const login = n?.author?.user?.login
        return login !== undefined ? Result.succeed(login) : Result.failVoid
      })
      const activeWeekSet = new Set<number>()
      for (const iso of commitDates) {
        const ms = parseEpochMillis(iso)
        if (ms !== null) activeWeekSet.add(Math.floor(ms / MS_PER_WEEK))
      }

      const pushedAt = node.pushedAt ?? node.createdAt ?? options.nowIso
      const createdAt = node.createdAt ?? undefined
      const rawHp = node.homepageUrl !== undefined && node.homepageUrl !== null
        ? String.trim(node.homepageUrl)
        : ""

      return Option.some({
        metrics: {
          repo: node.nameWithOwner ?? options.full,
          description: node.description ?? null,
          archived: node.isArchived === true,
          stars: node.stargazerCount ?? 0,
          forks: node.forkCount ?? 0,
          homepageUrl: rawHp.length > 0 ? rawHp : null,
          pushedAt,
          daysSincePush: daysBetween(pushedAt, options.nowMs),
          createdAt,
          repoAgeDays: createdAt !== undefined ? daysBetween(createdAt, options.nowMs) : undefined,
          commitsLast90d: history?.totalCount ?? 0,
          activeWeeksLast90d: activeWeekSet.size
        },
        extPrUserLogins: extractExternalUserLogins(node.pullRequests?.nodes),
        extIssueUserLogins: extractExternalUserLogins(node.issues?.nodes),
        commitAuthorLogins
      })
    })

    const fetchRepositories = Effect.fn("GitHub.fetchRepositories")(function*(
      uniqueRepos: ReadonlyArray<string>,
      nowMs: number,
      nowIso: string
    ): Effect.fn.Return<ReadonlyMap<string, GitHubRepositorySnapshot>> {
      const tokenOpt = yield* token.get
      if (Option.isNone(tokenOpt) || uniqueRepos.length === 0) {
        if (Option.isNone(tokenOpt)) {
          yield* Console.log("[stage4] Warning: No GITHUB_TOKEN found; skipping GitHub signals.")
        }
        return new Map<string, GitHubRepositorySnapshot>()
      }

      yield* Console.log(
        `[stage4] Querying GitHub GraphQL for ${uniqueRepos.length} unique repositories...`
      )
      const since90dIso = Option.match(DateTime.make(nowMs - 90 * MS_PER_DAY), {
        onNone: () => nowIso,
        onSome: DateTime.formatIso
      })

      const parsedRepos = Array.filterMap(uniqueRepos, (full) => {
        const parts = String.split("/")(full)
        const owner = parts[0]
        const name = parts[1]
        if (owner === undefined || name === undefined || owner.length === 0 || name.length === 0) {
          return Result.failVoid
        }
        return Result.succeed({ full, owner, name })
      })

      const entries = yield* Effect.forEach(
        parsedRepos,
        ({ full, name, owner }) =>
          fetchRepository({ full, owner, name, since90dIso, nowMs, nowIso }).pipe(
            Effect.map((snapshotOpt) => Option.map(snapshotOpt, (snapshot) => [full, snapshot] as const))
          ),
        { concurrency: 10 }
      )

      const resolved = new Map(Array.getSomes(entries))
      yield* Console.log(
        `[stage4] Resolved ${resolved.size}/${parsedRepos.length} GitHub repositories`
      )
      return resolved
    })

    const fetchReadme = Effect.fn("GitHub.fetchReadme")(function*(options: {
      readonly full: string
      readonly owner: string
      readonly name: string
    }): Effect.fn.Return<Option.Option<string>> {
      const resOpt = yield* queryRepositoryReadme({
        owner: options.owner,
        name: options.name
      }).pipe(
        Effect.timeoutOption(Duration.seconds(30)),
        Effect.orElseSucceed((): Option.Option<typeof RepositoryReadmeQuery.result.Type> => Option.none())
      )
      if (Option.isNone(resOpt)) return Option.none()
      const node = resOpt.value.repository
      if (node === undefined || node === null) return Option.none()
      const rawText = node.readmeUpper?.text ?? node.readmeLower?.text ?? null
      if (rawText === null || rawText.length === 0) return Option.none()
      const excerpt = extractReadmeExcerpt(rawText)
      return excerpt.length > 0 ? Option.some(excerpt) : Option.none()
    })

    const fetchReadmes = Effect.fn("GitHub.fetchReadmes")(function*(
      uniqueRepos: ReadonlyArray<string>
    ): Effect.fn.Return<ReadonlyMap<string, string>> {
      const tokenOpt = yield* token.get
      if (Option.isNone(tokenOpt) || uniqueRepos.length === 0) {
        return new Map<string, string>()
      }

      const parsedRepos = Array.filterMap(uniqueRepos, (full) => {
        const parts = String.split("/")(full)
        const owner = parts[0]
        const name = parts[1]
        if (owner === undefined || name === undefined || owner.length === 0 || name.length === 0) {
          return Result.failVoid
        }
        return Result.succeed({ full, owner, name })
      })

      const entries = yield* Effect.forEach(
        parsedRepos,
        ({ full, name, owner }) =>
          fetchReadme({ full, owner, name }).pipe(
            Effect.map((readmeOpt) => Option.map(readmeOpt, (excerpt) => [full, excerpt] as const))
          ),
        { concurrency: 12 }
      )

      return new Map(Array.getSomes(entries))
    })

    return { fetchRepositories, fetchReadmes } as const
  })
}) {
  static readonly layerFromProtocol = Layer.effect(this, this.make).pipe(
    Layer.provide(GitHubAuth.layer)
  )

  private static readonly rateLimitedHttpLayer = Layer.effect(
    HttpClient.HttpClient,
    Effect.gen(function*() {
      const baseClient = yield* HttpClient.HttpClient
      const limiter = yield* RateLimiter.RateLimiter
      return baseClient.pipe(
        HttpClient.withRateLimiter({
          limiter,
          key: "api.github.com",
          algorithm: "token-bucket",
          limit: 1,
          window: "1 second",
          times: 3,
          failsWith: "HttpClientError"
        })
      )
    })
  ).pipe(Layer.provide(RateLimiter.layer.pipe(Layer.provide(RateLimiter.layerStoreMemory))))

  static readonly layer = this.layerFromProtocol.pipe(
    Layer.provide(
      Layer.merge(
        GraphQLProtocol.layerHttp({ url: GITHUB_GRAPHQL_URL }).pipe(
          Layer.provide(this.rateLimitedHttpLayer)
        ),
        GitHubToken.layer
      )
    )
  )
}
