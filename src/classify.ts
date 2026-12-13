import { createHash } from "node:crypto";
import { AnthropicClient, AnthropicLanguageModel } from "@effect/ai-anthropic";
import { OpenAiClient, OpenAiLanguageModel } from "@effect/ai-openai";
import { OpenRouterClient, OpenRouterLanguageModel } from "@effect/ai-openrouter";
import { Console, Effect, FileSystem, Layer, Redacted, Schema } from "effect";
import { LanguageModel } from "effect/ai";
import type { HttpClient } from "effect/http";
import {
  RepoClassificationResultSchema,
  type ScoredRepository,
  TOPIC_LABELS,
  type Topic,
  type TopicCacheEntry,
  type TopicsCache,
  TopicsCacheSchema,
} from "./schema.ts";

export interface ResolvedAiProvider {
  readonly provider: "anthropic" | "openai" | "openrouter";
  readonly model: string;
  readonly layer: Layer.Layer<LanguageModel.LanguageModel, never, HttpClient.HttpClient>;
}

/**
 * Auto-detect an `effect/ai` LanguageModel layer from environment variables:
 *   1. ANTHROPIC_API_KEY  (default model: claude-haiku-4-5-20251001)
 *   2. OPENAI_API_KEY     (default model: gpt-4o-mini)
 *   3. OPENROUTER_API_KEY (default model: google/gemini-2.5-flash-lite)
 * Override with `AI_PROVIDER` and/or `AI_MODEL`.
 */
export function resolveAiProviderLayer(
  modelOverride?: string
): ResolvedAiProvider | null {
  const preferred = process.env.AI_PROVIDER?.trim().toLowerCase();
  const explicitModel = modelOverride?.trim() || process.env.AI_MODEL?.trim() || undefined;

  const tryAnthropic = (): ResolvedAiProvider | null => {
    const key = process.env.ANTHROPIC_API_KEY?.trim();
    if (!key) return null;
    const model = explicitModel ?? "claude-haiku-4-5-20251001";
    return {
      provider: "anthropic",
      model,
      layer: AnthropicLanguageModel.layer({ model }).pipe(
        Layer.provide(AnthropicClient.layer({ apiKey: Redacted.make(key) }))
      ),
    };
  };

  const tryOpenAi = (): ResolvedAiProvider | null => {
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key) return null;
    const model = explicitModel ?? "gpt-4o-mini";
    return {
      provider: "openai",
      model,
      layer: OpenAiLanguageModel.layer({ model }).pipe(
        Layer.provide(OpenAiClient.layer({ apiKey: Redacted.make(key) }))
      ),
    };
  };

  const tryOpenRouter = (): ResolvedAiProvider | null => {
    const key = process.env.OPENROUTER_API_KEY?.trim();
    if (!key) return null;
    const model = explicitModel ?? "google/gemini-2.5-flash-lite";
    return {
      provider: "openrouter",
      model,
      layer: OpenRouterLanguageModel.layer({ model }).pipe(
        Layer.provide(OpenRouterClient.layer({ apiKey: Redacted.make(key) }))
      ),
    };
  };

  if (preferred === "anthropic") return tryAnthropic();
  if (preferred === "openai") return tryOpenAi();
  if (preferred === "openrouter") return tryOpenRouter();
  return tryAnthropic() ?? tryOpenAi() ?? tryOpenRouter();
}

export function computeRepoContentHash(repo: ScoredRepository): string {
  const payload = JSON.stringify({
    repo: repo.repoFull.toLowerCase(),
    githubDescription: repo.githubDescription,
    flagshipDescription: repo.flagship.description,
    packages: repo.packages.map((p) => p.name).sort(),
    keywords: repo.flagship.keywords.slice(0, 12),
  });
  return createHash("sha256").update(payload).digest("hex").slice(0, 16);
}

/**
 * Deterministic fallback classifier used only when no LLM API key is configured.
 */
export function heuristicClassifyRepo(repo: ScoredRepository): {
  readonly topic: Topic;
  readonly summary: string;
} {
  const pkgNames = repo.packages.map((p) => p.name).join(" ");
  const text = `${repo.repoFull} ${pkgNames} ${repo.githubDescription} ${repo.flagship.description} ${repo.flagship.keywords.join(" ")}`.toLowerCase();

  let topic: Topic = "other";
  if (/\b(eslint|oxlint|biome|ts-plugin|linter|analyzer|codemod|scaffold)\b/.test(text)) {
    topic = "dev-tooling";
  } else if (/\b(playwright|vitest|jest|browser automation|chromium|webkit|gherkin|bdd|testing)\b/.test(text)) {
    topic = "testing";
  } else if (/\b(ethereum|evm|solana|web3|blockchain|wallet|ens|sui|cardano|radix)\b/.test(text)) {
    topic = "blockchain";
  } else if (/\b(auth|oauth|oidc|jwt|session|rbac|abac|argon2|login|better-auth)\b/.test(text)) {
    topic = "auth";
  } else if (/\b(opentelemetry|otel|tracing|tracer|telemetry|sentry|observability|wide-event)\b/.test(text)) {
    topic = "observability";
  } else if (/\b(queue|job|jobs|amqp|kafka|nats|inngest|workflow|workflows|durable|pubsub|mq)\b/.test(text)) {
    topic = "messaging-workflows";
  } else if (/\b(ai|llm|agent|agents|mcp|openai|anthropic|claude|gemini|webmcp|prompt)\b/.test(text)) {
    topic = "ai-agents-mcp";
  } else if (/\b(openapi|swagger|orval|grpc|protobuf|codegen)\b/.test(text)) {
    topic = "openapi-codegen";
  } else if (/\b(postgres|mysql|sqlite|sql|drizzle|prisma|kysely|dynamodb|mongo|mongodb|neo4j|redis|orm|database|virtual-fs|vfs)\b/.test(text)) {
    topic = "database-storage";
  } else if (/\b(aws|cloudflare|gcp|azure|pulumi|terraform|docker|lambda|kubernetes|alchemy|iac|infra|deploy)\b/.test(text)) {
    topic = "cloud-infra";
  } else if (/\b(http|rpc|orpc|trpc|graphql|rest|jsonapi|fetch|effetch|webhook|websocket)\b/.test(text)) {
    topic = "http-rpc-api";
  } else if (/\b(sveltekit|nextjs|next\.js|astro|studiocms|hono|fastify|remix|vite)\b/.test(text)) {
    topic = "framework-integration";
  } else if (/\b(xstate|statechart|state machine|foldkit|form|forms|react|svelte|swiftui|dom|atom|tea|ui)\b/.test(text)) {
    topic = "state-and-ui";
  } else if (/\b(cli|terminal|tui|console|ansi|pretty-print|boxes|usage-spec)\b/.test(text)) {
    topic = "cli-terminal";
  } else if (/\b(sdk|client|supabase|firebase|neon|attio|discord|putio|rivet|opencode|stripe|slack)\b/.test(text)) {
    topic = "sdk-api-client";
  } else if (/\b(schema|parse|parser|units|glob|dxos|util|utils|env|varlock)\b/.test(text)) {
    topic = "schema-data-utils";
  }

  const rawSummary =
    repo.githubDescription ||
    repo.flagship.description ||
    `Effect library (${repo.flagship.name}).`;
  const summary = rawSummary.replace(/\s+/g, " ").trim().slice(0, 140);

  return { topic, summary };
}

const TAXONOMY_PROMPT_LIST = Object.entries(TOPIC_LABELS)
  .map(([k, label]) => `- "${k}": ${label}`)
  .join("\n");

/**
 * Classify a single repository via `effect/ai`'s `LanguageModel.generateObject`.
 */
export const classifyRepoWithEffectAi = (repo: ScoredRepository) =>
  Effect.gen(function* () {
    const model = yield* LanguageModel.LanguageModel;
    const prompt = [
      "You are maintaining Effect Universe, an automated directory of active community repositories in the Effect TypeScript ecosystem.",
      "Assign the single best topic from this taxonomy and write one crisp, factual summary sentence (max 130 chars, no marketing hype, do not repeat the repo name):",
      "",
      TAXONOMY_PROMPT_LIST,
      "",
      `Repository: ${repo.repoFull}`,
      `GitHub description: ${repo.githubDescription || "(none)"}`,
      `Published npm packages: ${repo.packages.map((p) => p.name).slice(0, 10).join(", ")}`,
      `Flagship npm description: ${repo.flagship.description || "(none)"}`,
      `Keywords: ${repo.flagship.keywords.slice(0, 12).join(", ") || "(none)"}`,
      `Docs URL: ${repo.docsUrl ?? "(none)"}`,
    ].join("\n");

    const response = yield* model.generateObject({
      prompt,
      schema: RepoClassificationResultSchema,
      objectName: "repo_classification",
    });
    return response.value;
  });

export const loadTopicsCache = (cachePath: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const exists = yield* fs.exists(cachePath);
    if (!exists) return {} as Record<string, TopicCacheEntry>;
    const raw = yield* fs.readFileString(cachePath);
    const decoded = yield* Schema.decodeUnknownEffect(
      Schema.fromJsonString(TopicsCacheSchema)
    )(raw).pipe(Effect.orElseSucceed(() => ({} as TopicsCache)));
    return { ...decoded } as Record<string, TopicCacheEntry>;
  });

export const saveTopicsCache = (
  cachePath: string,
  cache: Readonly<Record<string, TopicCacheEntry>>
) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const sorted = Object.fromEntries(
      Object.entries(cache).sort(([a], [b]) => a.localeCompare(b))
    );
    yield* fs.writeFileString(cachePath, JSON.stringify(sorted, null, 2) + "\n");
  });

/**
 * Classify curated repositories incrementally (reusing `data/topics.json` when contentHash matches,
 * honoring `seeds.json` manual topicOverrides, and calling `effect/ai` only on new/changed repos
 * or all repos when `forceAll` is true).
 */
export const classifyRepositories = (options: {
  readonly repos: ReadonlyArray<ScoredRepository>;
  readonly topicsPath: string;
  readonly topicOverrides: Readonly<Record<string, string>>;
  readonly forceAll?: boolean;
  readonly modelOverride?: string;
}) =>
  Effect.gen(function* () {
    const cache = yield* loadTopicsCache(options.topicsPath);
    const nowIso = new Date().toISOString();
    const aiProvider = resolveAiProviderLayer(options.modelOverride);

    const normalizedOverrides = new Map<string, Topic>();
    for (const [k, v] of Object.entries(options.topicOverrides)) {
      const decoded = Schema.decodeUnknownOption(RepoClassificationResultSchema.fields.topic)(v);
      if (decoded._tag === "Some") {
        normalizedOverrides.set(k.toLowerCase(), decoded.value);
      }
    }

    const toClassify: Array<{ readonly repo: ScoredRepository; readonly hash: string }> = [];
    for (const repo of options.repos) {
      const hash = computeRepoContentHash(repo);
      const overrideTopic = normalizedOverrides.get(repo.repoKey);
      const existing = cache[repo.repoKey];

      if (overrideTopic) {
        cache[repo.repoKey] = {
          topic: overrideTopic,
          summary:
            existing?.summary ||
            repo.githubDescription ||
            repo.flagship.description ||
            `Effect library (${repo.flagship.name}).`,
          contentHash: hash,
          source: "manual-override",
          classifiedAt: existing?.source === "manual-override" ? existing.classifiedAt : nowIso,
        };
        continue;
      }

      if (!options.forceAll && existing && existing.contentHash === hash) {
        continue;
      }
      toClassify.push({ repo, hash });
    }

    if (toClassify.length === 0) {
      yield* Console.log(
        `[classify] All ${options.repos.length} curated repositories already up to date in ${options.topicsPath}`
      );
      yield* saveTopicsCache(options.topicsPath, cache);
      return cache;
    }

    if (aiProvider) {
      yield* Console.log(
        `[classify] Classifying ${toClassify.length}/${options.repos.length} repositories via effect/ai (${aiProvider.provider} / ${aiProvider.model})...`
      );
      yield* Effect.forEach(
        toClassify,
        ({ repo, hash }) =>
          classifyRepoWithEffectAi(repo).pipe(
            Effect.tap((res) =>
              Effect.sync(() => {
                cache[repo.repoKey] = {
                  topic: res.topic,
                  summary: res.summary.replace(/\s+/g, " ").trim().slice(0, 140),
                  contentHash: hash,
                  source: "effect-ai",
                  model: `${aiProvider.provider}/${aiProvider.model}`,
                  classifiedAt: nowIso,
                };
              })
            ),
            Effect.catch(() =>
              Effect.sync(() => {
                const fb = heuristicClassifyRepo(repo);
                cache[repo.repoKey] = {
                  topic: fb.topic,
                  summary: fb.summary,
                  contentHash: hash,
                  source: "heuristic",
                  classifiedAt: nowIso,
                };
              })
            )
          ),
        { concurrency: 6, discard: true }
      ).pipe(Effect.provide(aiProvider.layer));
    } else {
      yield* Console.log(
        `[classify] No AI API key found (ANTHROPIC_API_KEY / OPENAI_API_KEY / OPENROUTER_API_KEY); classifying ${toClassify.length} repos via deterministic fallback...`
      );
      for (const { repo, hash } of toClassify) {
        const fb = heuristicClassifyRepo(repo);
        cache[repo.repoKey] = {
          topic: fb.topic,
          summary: fb.summary,
          contentHash: hash,
          source: "heuristic",
          classifiedAt: nowIso,
        };
      }
    }

    yield* saveTopicsCache(options.topicsPath, cache);
    return cache;
  });
