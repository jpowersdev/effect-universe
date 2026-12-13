import { AnthropicClient, AnthropicLanguageModel } from "@effect/ai-anthropic"
import { OpenAiClient, OpenAiLanguageModel } from "@effect/ai-openai"
import { OpenRouterClient, OpenRouterLanguageModel } from "@effect/ai-openrouter"
import {
  Array,
  Config,
  Console,
  DateTime,
  Effect,
  FileSystem,
  Hash,
  Option,
  Order,
  Record,
  Schema,
  String
} from "effect"
import { LanguageModel } from "effect/ai"
import type { HttpClient } from "effect/http"
import type { ScoredRepository } from "./Scoring.ts"

export const TopicSchema = Schema.Literals([
  "ai-agents-mcp",
  "auth",
  "blockchain",
  "cli-terminal",
  "cloud-infra",
  "database-storage",
  "dev-tooling",
  "framework-integration",
  "http-rpc-api",
  "messaging-workflows",
  "observability",
  "openapi-codegen",
  "schema-data-utils",
  "sdk-api-client",
  "state-and-ui",
  "testing",
  "other"
])
export type Topic = typeof TopicSchema.Type

export const TOPIC_LABELS: Readonly<Record<Topic, string>> = {
  "ai-agents-mcp": "AI, Agents & MCP",
  auth: "Authentication",
  blockchain: "Web3 & Blockchain",
  "cli-terminal": "CLI & Terminal",
  "cloud-infra": "Cloud & Infrastructure",
  "database-storage": "Databases & Storage",
  "dev-tooling": "Dev Tooling",
  "framework-integration": "Framework Integrations",
  "http-rpc-api": "HTTP, RPC & APIs",
  "messaging-workflows": "Messaging & Workflows",
  observability: "Observability",
  "openapi-codegen": "OpenAPI & Codegen",
  "schema-data-utils": "Schema & Utilities",
  "sdk-api-client": "SDKs & API Clients",
  "state-and-ui": "State & UI",
  testing: "Testing & Browser Automation",
  other: "Other"
}

export const RepoClassificationResultSchema = Schema.Struct({
  topic: TopicSchema.annotate({
    description: "The single best topic bucket for this repository from the fixed Effect ecosystem taxonomy."
  }),
  summary: Schema.String.annotate({
    description:
      "One crisp, factual sentence (max 130 characters) describing what this repository provides for Effect users. No marketing fluff, no leading repo name."
  })
})
export type RepoClassificationResult = typeof RepoClassificationResultSchema.Type

export const TopicCacheEntrySchema = Schema.Struct({
  topic: TopicSchema,
  summary: Schema.String,
  contentHash: Schema.String,
  source: Schema.Literals(["effect-ai", "manual-override", "heuristic", "curated-seed"]),
  model: Schema.optional(Schema.String),
  classifiedAt: Schema.String
})
export type TopicCacheEntry = typeof TopicCacheEntrySchema.Type

export const TopicsCacheSchema = Schema.Record(Schema.String, TopicCacheEntrySchema)
export type TopicsCache = typeof TopicsCacheSchema.Type

const TopicsCacheJsonSchema = Schema.fromJsonString(TopicsCacheSchema, { space: 2 })

export interface ResolvedAiProvider {
  readonly provider: "anthropic" | "openai" | "openrouter"
  readonly model: string
  readonly makeLanguageModel: Effect.Effect<LanguageModel.LanguageModel, never, HttpClient.HttpClient>
}

/**
 * Auto-detect an `effect/ai` LanguageModel via Effect `Config`:
 *   1. ANTHROPIC_API_KEY  (default model: claude-haiku-4-5-20251001)
 *   2. OPENAI_API_KEY     (default model: gpt-4o-mini)
 *   3. OPENROUTER_API_KEY (default model: google/gemini-2.5-flash-lite)
 * Override with `AI_PROVIDER` and/or `AI_MODEL`.
 */
export const resolveAiProvider = Effect.fn("resolveAiProvider")(function*(
  modelOverride?: string
) {
  const preferredOpt = yield* Config.option(Config.String("AI_PROVIDER")).pipe(
    Effect.orElseSucceed(() => Option.none())
  )
  const envModelOpt = yield* Config.option(Config.String("AI_MODEL")).pipe(
    Effect.orElseSucceed(() => Option.none())
  )
  const anthropicKeyOpt = yield* Config.option(Config.Redacted("ANTHROPIC_API_KEY")).pipe(
    Effect.orElseSucceed(() => Option.none())
  )
  const openAiKeyOpt = yield* Config.option(Config.Redacted("OPENAI_API_KEY")).pipe(
    Effect.orElseSucceed(() => Option.none())
  )
  const openRouterKeyOpt = yield* Config.option(Config.Redacted("OPENROUTER_API_KEY")).pipe(
    Effect.orElseSucceed(() => Option.none())
  )

  const preferred = Option.match(preferredOpt, {
    onNone: () => "",
    onSome: (v) => String.toLowerCase(String.trim(v))
  })
  const trimmedOverride = modelOverride !== undefined ? String.trim(modelOverride) : ""
  const envModel = Option.match(envModelOpt, {
    onNone: () => "",
    onSome: (v) => String.trim(v)
  })
  const explicitModel = trimmedOverride.length > 0
    ? trimmedOverride
    : envModel.length > 0
    ? envModel
    : undefined

  const tryAnthropic = (): Option.Option<ResolvedAiProvider> =>
    Option.map(anthropicKeyOpt, (apiKey): ResolvedAiProvider => {
      const model = explicitModel ?? "claude-haiku-4-5-20251001"
      return {
        provider: "anthropic",
        model,
        makeLanguageModel: AnthropicLanguageModel.make({ model }).pipe(
          Effect.provideServiceEffect(
            AnthropicClient.AnthropicClient,
            AnthropicClient.make({ apiKey })
          )
        )
      }
    })

  const tryOpenAi = (): Option.Option<ResolvedAiProvider> =>
    Option.map(openAiKeyOpt, (apiKey): ResolvedAiProvider => {
      const model = explicitModel ?? "gpt-4o-mini"
      return {
        provider: "openai",
        model,
        makeLanguageModel: OpenAiLanguageModel.make({ model }).pipe(
          Effect.provideServiceEffect(
            OpenAiClient.OpenAiClient,
            OpenAiClient.make({ apiKey })
          )
        )
      }
    })

  const tryOpenRouter = (): Option.Option<ResolvedAiProvider> =>
    Option.map(openRouterKeyOpt, (apiKey): ResolvedAiProvider => {
      const model = explicitModel ?? "google/gemini-2.5-flash-lite"
      return {
        provider: "openrouter",
        model,
        makeLanguageModel: OpenRouterLanguageModel.make({ model }).pipe(
          Effect.provideServiceEffect(
            OpenRouterClient.OpenRouterClient,
            OpenRouterClient.make({ apiKey })
          )
        )
      }
    })

  if (preferred === "anthropic") return tryAnthropic()
  if (preferred === "openai") return tryOpenAi()
  if (preferred === "openrouter") return tryOpenRouter()
  return tryAnthropic().pipe(Option.orElse(tryOpenAi), Option.orElse(tryOpenRouter))
})

const compareString: Order.Order<string> = (a, b) => String.localeCompare(b)(a)

/**
 * Deterministic content hash (pure Effect `Hash`, zero Node crypto imports)
 * used to detect when a curated repo's metadata changed enough to reclassify.
 */
export function computeRepoContentHash(repo: ScoredRepository): string {
  const pkgNames = Array.sort(Array.map(repo.packages, (p) => p.name), compareString)
  const keywords = Array.take(repo.flagship.keywords, 12)
  const canonical = Array.join([
    String.toLowerCase(repo.repoFull),
    repo.githubDescription,
    repo.flagship.description,
    Array.join(pkgNames, ","),
    Array.join(keywords, ",")
  ], "\n")
  const h1 = Hash.string(canonical) >>> 0
  const h2 = Hash.string(`v2:${canonical}`) >>> 0
  return `${String.padStart(8, "0")(h1.toString(16))}${String.padStart(8, "0")(h2.toString(16))}`
}

/**
 * Deterministic fallback classifier used only when no LLM API key is configured.
 */
export function heuristicClassifyRepo(repo: ScoredRepository): {
  readonly topic: Topic
  readonly summary: string
} {
  const pkgNames = Array.join(Array.map(repo.packages, (p) => p.name), " ")
  const text = String.toLowerCase(
    `${repo.repoFull} ${pkgNames} ${repo.githubDescription} ${repo.flagship.description} ${
      Array.join(repo.flagship.keywords, " ")
    }`
  )

  let topic: Topic = "other"
  if (/\b(eslint|oxlint|biome|ts-plugin|linter|analyzer|codemod|scaffold)\b/.test(text)) {
    topic = "dev-tooling"
  } else if (/\b(playwright|vitest|jest|browser automation|chromium|webkit|gherkin|bdd|testing)\b/.test(text)) {
    topic = "testing"
  } else if (/\b(ethereum|evm|solana|web3|blockchain|wallet|ens|sui|cardano|radix)\b/.test(text)) {
    topic = "blockchain"
  } else if (/\b(auth|oauth|oidc|jwt|session|rbac|abac|argon2|login|better-auth)\b/.test(text)) {
    topic = "auth"
  } else if (/\b(opentelemetry|otel|tracing|tracer|telemetry|sentry|observability|wide-event)\b/.test(text)) {
    topic = "observability"
  } else if (/\b(queue|job|jobs|amqp|kafka|nats|inngest|workflow|workflows|durable|pubsub|mq)\b/.test(text)) {
    topic = "messaging-workflows"
  } else if (/\b(ai|llm|agent|agents|mcp|openai|anthropic|claude|gemini|webmcp|prompt)\b/.test(text)) {
    topic = "ai-agents-mcp"
  } else if (/\b(openapi|swagger|orval|grpc|protobuf|codegen)\b/.test(text)) {
    topic = "openapi-codegen"
  } else if (
    /\b(postgres|mysql|sqlite|sql|drizzle|prisma|kysely|dynamodb|mongo|mongodb|neo4j|redis|orm|database|virtual-fs|vfs)\b/
      .test(text)
  ) {
    topic = "database-storage"
  } else if (
    /\b(aws|cloudflare|gcp|azure|pulumi|terraform|docker|lambda|kubernetes|alchemy|iac|infra|deploy)\b/.test(text)
  ) {
    topic = "cloud-infra"
  } else if (/\b(http|rpc|orpc|trpc|graphql|rest|jsonapi|fetch|effetch|webhook|websocket)\b/.test(text)) {
    topic = "http-rpc-api"
  } else if (/\b(sveltekit|nextjs|next\.js|astro|studiocms|hono|fastify|remix|vite)\b/.test(text)) {
    topic = "framework-integration"
  } else if (
    /\b(xstate|statechart|state machine|foldkit|form|forms|react|svelte|swiftui|dom|atom|tea|ui)\b/.test(text)
  ) {
    topic = "state-and-ui"
  } else if (/\b(cli|terminal|tui|console|ansi|pretty-print|boxes|usage-spec)\b/.test(text)) {
    topic = "cli-terminal"
  } else if (/\b(sdk|client|supabase|firebase|neon|attio|discord|putio|rivet|opencode|stripe|slack)\b/.test(text)) {
    topic = "sdk-api-client"
  } else if (/\b(schema|parse|parser|units|glob|dxos|util|utils|env|varlock)\b/.test(text)) {
    topic = "schema-data-utils"
  }

  const rawSummary = repo.githubDescription.length > 0
    ? repo.githubDescription
    : repo.flagship.description.length > 0
    ? repo.flagship.description
    : `Effect library (${repo.flagship.name}).`
  const summary = String.slice(0, 140)(String.trim(String.replace(/\s+/g, " ")(rawSummary)))

  return { topic, summary }
}

const TAXONOMY_PROMPT_LIST = Array.join(
  Array.map(Record.toEntries(TOPIC_LABELS), ([k, label]) => `- "${k}": ${label}`),
  "\n"
)

/**
 * Classify a single repository via `effect/ai`'s `LanguageModel.generateObject`.
 */
export const classifyRepoWithEffectAi = Effect.fn("classifyRepoWithEffectAi")(function*(
  repo: ScoredRepository
) {
  const model = yield* LanguageModel.LanguageModel
  const pkgList = Array.join(Array.map(Array.take(repo.packages, 10), (p) => p.name), ", ")
  const kwList = Array.join(Array.take(repo.flagship.keywords, 12), ", ")
  const prompt = Array.join([
    "You are maintaining Effect Universe, an automated directory of active community repositories in the Effect TypeScript ecosystem.",
    "Assign the single best topic from this taxonomy and write one crisp, factual summary sentence (max 130 chars, no marketing hype, do not repeat the repo name):",
    "",
    TAXONOMY_PROMPT_LIST,
    "",
    `Repository: ${repo.repoFull}`,
    `GitHub description: ${repo.githubDescription.length > 0 ? repo.githubDescription : "(none)"}`,
    `Published npm packages: ${pkgList}`,
    `Flagship npm description: ${repo.flagship.description.length > 0 ? repo.flagship.description : "(none)"}`,
    `Keywords: ${kwList.length > 0 ? kwList : "(none)"}`,
    `Docs URL: ${repo.docsUrl ?? "(none)"}`
  ], "\n")

  const response = yield* model.generateObject({
    prompt,
    schema: RepoClassificationResultSchema,
    objectName: "repo_classification"
  })
  return response.value
})

export const loadTopicsCache = Effect.fn("loadTopicsCache")(function*(cachePath: string) {
  const fs = yield* FileSystem.FileSystem
  const exists = yield* fs.exists(cachePath)
  const out: Record<string, TopicCacheEntry> = {}
  if (!exists) return out
  const raw = yield* fs.readFileString(cachePath)
  const decoded = yield* Schema.decodeEffect(TopicsCacheJsonSchema)(raw).pipe(
    Effect.orElseSucceed((): TopicsCache => ({}))
  )
  for (const [k, v] of Record.toEntries(decoded)) {
    out[k] = v
  }
  return out
})

const compareCacheEntry: Order.Order<readonly [string, TopicCacheEntry]> = (a, b) => compareString(a[0], b[0])

export const saveTopicsCache = Effect.fn("saveTopicsCache")(function*(
  cachePath: string,
  cache: Readonly<Record<string, TopicCacheEntry>>
) {
  const fs = yield* FileSystem.FileSystem
  const sortedEntries = Array.sort(Record.toEntries(cache), compareCacheEntry)
  const sorted = Record.fromEntries(sortedEntries)
  const encoded = yield* Schema.encodeEffect(TopicsCacheJsonSchema)(sorted)
  yield* fs.writeFileString(cachePath, `${encoded}\n`)
})

/**
 * Classify curated repositories incrementally (reusing `data/topics.json` when contentHash matches,
 * and calling `effect/ai` only on new/changed repos or all repos when `forceAll` is true).
 */
export const classifyRepositories = Effect.fn("classifyRepositories")(function*(options: {
  readonly repos: ReadonlyArray<ScoredRepository>
  readonly topicsPath: string
  readonly forceAll?: boolean
  readonly modelOverride?: string
}) {
  const cache = yield* loadTopicsCache(options.topicsPath)
  const now = yield* DateTime.now
  const nowIso = DateTime.formatIso(now)
  const aiProviderOpt = yield* resolveAiProvider(options.modelOverride)

  const toClassify: Array<{ readonly repo: ScoredRepository; readonly hash: string }> = []
  for (const repo of options.repos) {
    const hash = computeRepoContentHash(repo)
    const existing = cache[repo.repoKey]

    if (options.forceAll !== true && existing !== undefined && existing.contentHash === hash) {
      continue
    }
    toClassify.push({ repo, hash })
  }

  if (toClassify.length === 0) {
    yield* Console.log(
      `[classify] All ${options.repos.length} curated repositories already up to date in ${options.topicsPath}`
    )
    yield* saveTopicsCache(options.topicsPath, cache)
    return cache
  }

  if (Option.isSome(aiProviderOpt)) {
    const aiProvider = aiProviderOpt.value
    yield* Console.log(
      `[classify] Classifying ${toClassify.length}/${options.repos.length} repositories via effect/ai (${aiProvider.provider} / ${aiProvider.model})...`
    )
    const lm = yield* aiProvider.makeLanguageModel
    const runAiBatch = Effect.forEach(
      toClassify,
      ({ hash, repo }) =>
        classifyRepoWithEffectAi(repo).pipe(
          Effect.tap((res) =>
            Effect.sync(() => {
              cache[repo.repoKey] = {
                topic: res.topic,
                summary: String.slice(0, 140)(String.trim(String.replace(/\s+/g, " ")(res.summary))),
                contentHash: hash,
                source: "effect-ai",
                model: `${aiProvider.provider}/${aiProvider.model}`,
                classifiedAt: nowIso
              }
            })
          ),
          Effect.catch(() =>
            Effect.sync(() => {
              const fb = heuristicClassifyRepo(repo)
              cache[repo.repoKey] = {
                topic: fb.topic,
                summary: fb.summary,
                contentHash: hash,
                source: "heuristic",
                classifiedAt: nowIso
              }
            })
          )
        ),
      { concurrency: 6, discard: true }
    )
    yield* runAiBatch.pipe(Effect.provideService(LanguageModel.LanguageModel, lm))
  } else {
    yield* Console.log(
      `[classify] No AI API key found (ANTHROPIC_API_KEY / OPENAI_API_KEY / OPENROUTER_API_KEY); classifying ${toClassify.length} repos via deterministic fallback...`
    )
    for (const { hash, repo } of toClassify) {
      const fb = heuristicClassifyRepo(repo)
      cache[repo.repoKey] = {
        topic: fb.topic,
        summary: fb.summary,
        contentHash: hash,
        source: "heuristic",
        classifiedAt: nowIso
      }
    }
  }

  yield* saveTopicsCache(options.topicsPath, cache)
  return cache
})
