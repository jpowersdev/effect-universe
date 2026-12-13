/* oxlint-disable effecttsgo/experimental-api-usage */
import { AnthropicClient, AnthropicLanguageModel } from "@effect/ai-anthropic"
import { OpenAiClient, OpenAiLanguageModel } from "@effect/ai-openai"
import { OpenRouterClient, OpenRouterLanguageModel } from "@effect/ai-openrouter"
import { Config, Context, Effect, Layer, Option, Redacted, String } from "effect"
import type { LanguageModel } from "effect/ai"
import { HttpClient, type HttpClientRequest } from "effect/http"
import { RateLimiter } from "effect/persistence"

export type AiProviderName = "anthropic" | "openai" | "openrouter"

const resolveAiHostKey = (req: HttpClientRequest.HttpClientRequest): string => {
  try {
    return new URL(req.url).host
  } catch {
    return "ai"
  }
}

export interface ResolvedAiModel {
  readonly provider: AiProviderName
  readonly model: string
  readonly languageModel: LanguageModel.LanguageModel
}

/**
 * Auto-detect an `effect/ai` LanguageModel via Effect `Config`:
 *   1. ANTHROPIC_API_KEY  (default model: claude-haiku-4-5-20251001)
 *   2. OPENAI_API_KEY     (default model: gpt-4o-mini)
 *   3. OPENROUTER_API_KEY (default model: anthropic/claude-haiku-5.5)
 * Override with `AI_PROVIDER` and/or `AI_MODEL`.
 */
export class Ai extends Context.Service<Ai>()("effect-universe/Ai", {
  make: Effect.gen(function*() {
    const baseHttpClient = yield* HttpClient.HttpClient
    const limiter = yield* RateLimiter.RateLimiter
    const httpClient = baseHttpClient.pipe(
      HttpClient.withRateLimiter({
        limiter,
        key: resolveAiHostKey,
        algorithm: "token-bucket",
        limit: 2,
        window: "1 second",
        times: 3,
        failsWith: "HttpClientError"
      })
    )

    const makeAnthropic = Effect.fn("Ai.makeAnthropic")(function*(
      apiKey: Redacted.Redacted,
      model: string
    ): Effect.fn.Return<ResolvedAiModel> {
      const client = yield* AnthropicClient.make({ apiKey }).pipe(
        Effect.provideService(HttpClient.HttpClient, httpClient)
      )
      const languageModel = yield* AnthropicLanguageModel.make({ model }).pipe(
        Effect.provideService(AnthropicClient.AnthropicClient, client)
      )
      return { provider: "anthropic", model, languageModel }
    })

    const makeOpenAi = Effect.fn("Ai.makeOpenAi")(function*(
      apiKey: Redacted.Redacted,
      model: string
    ): Effect.fn.Return<ResolvedAiModel> {
      const client = yield* OpenAiClient.make({ apiKey }).pipe(
        Effect.provideService(HttpClient.HttpClient, httpClient)
      )
      const languageModel = yield* OpenAiLanguageModel.make({ model }).pipe(
        Effect.provideService(OpenAiClient.OpenAiClient, client)
      )
      return { provider: "openai", model, languageModel }
    })

    const makeOpenRouter = Effect.fn("Ai.makeOpenRouter")(function*(
      apiKey: Redacted.Redacted,
      model: string
    ): Effect.fn.Return<ResolvedAiModel> {
      const client = yield* OpenRouterClient.make({ apiKey }).pipe(
        Effect.provideService(HttpClient.HttpClient, httpClient)
      )
      const languageModel = yield* OpenRouterLanguageModel.make({
        model,
        config: {
          provider: { require_parameters: true },
          plugins: [{ id: "response-healing", enabled: true }]
        }
      }).pipe(
        Effect.provideService(OpenRouterClient.OpenRouterClient, client)
      )
      return { provider: "openrouter", model, languageModel }
    })

    const readNonEmptySecret = Effect.fn("Ai.readNonEmptySecret")(function*(
      name: string
    ): Effect.fn.Return<Option.Option<Redacted.Redacted>> {
      const opt = yield* Config.option(Config.Redacted(name)).pipe(
        Effect.orElseSucceed((): Option.Option<Redacted.Redacted> => Option.none())
      )
      return Option.filter(opt, (r) => r.pipe(Redacted.value, String.trim).length > 0)
    })

    const resolveModel = Effect.fn("Ai.resolveModel")(function*(
      modelOverride?: string
    ): Effect.fn.Return<Option.Option<ResolvedAiModel>> {
      const preferredOpt = yield* Config.option(Config.String("AI_PROVIDER")).pipe(
        Effect.orElseSucceed((): Option.Option<string> => Option.none())
      )
      const envModelOpt = yield* Config.option(Config.String("AI_MODEL")).pipe(
        Effect.orElseSucceed((): Option.Option<string> => Option.none())
      )
      const anthropicKeyOpt = yield* readNonEmptySecret("ANTHROPIC_API_KEY")
      const openAiKeyOpt = yield* readNonEmptySecret("OPENAI_API_KEY")
      const openRouterKeyOpt = yield* readNonEmptySecret("OPENROUTER_API_KEY")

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

      const tryAnthropic = () =>
        Option.isSome(anthropicKeyOpt)
          ? makeAnthropic(anthropicKeyOpt.value, explicitModel ?? "claude-haiku-4-5-20251001").pipe(Effect.asSome)
          : Effect.succeedNone

      const tryOpenAi = () =>
        Option.isSome(openAiKeyOpt)
          ? makeOpenAi(openAiKeyOpt.value, explicitModel ?? "gpt-4o-mini").pipe(Effect.asSome)
          : Effect.succeedNone

      const tryOpenRouter = () =>
        Option.isSome(openRouterKeyOpt)
          ? makeOpenRouter(openRouterKeyOpt.value, explicitModel ?? "anthropic/claude-haiku-5.5").pipe(Effect.asSome)
          : Effect.succeedNone

      if (preferred === "anthropic") return yield* tryAnthropic()
      if (preferred === "openai") return yield* tryOpenAi()
      if (preferred === "openrouter") return yield* tryOpenRouter()

      const first = yield* tryAnthropic()
      if (Option.isSome(first)) return first
      const second = yield* tryOpenAi()
      if (Option.isSome(second)) return second
      return yield* tryOpenRouter()
    })

    return { resolveModel } as const
  })
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(
    Layer.provide(RateLimiter.layer.pipe(Layer.provide(RateLimiter.layerStoreMemory)))
  )
}
