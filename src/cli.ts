import { BunHttpClient, BunRuntime, BunServices } from "@effect/platform-bun"
import { Array, Console, Effect, FileSystem, Layer, Number, Option, Path, Schema } from "effect"
import { Command, Flag } from "effect/cli"
import { classifyRepositories, loadTopicsCache } from "./Classifier.ts"
import { GitHub } from "./GitHub.ts"
import { DEFAULT_CHURN_THRESHOLDS, evaluateReadmeGuard, readGitFileAtRef, writeGithubOutputs } from "./Guard.ts"
import { collectIndexDocument, type IndexDocument, IndexDocumentSchema } from "./Indexer.ts"
import { Npm } from "./Npm.ts"
import { renderArtifacts } from "./Renderer.ts"
import { DEFAULT_INCLUSION_CUTOFF, rollupRepositories, selectCuratedRepositories } from "./Scoring.ts"

const IndexDocumentJsonSchema = Schema.fromJsonString(IndexDocumentSchema, { space: 2 })

const resolveRepoPaths = Effect.gen(function*() {
  const path = yield* Path.Path
  const root = process.cwd()
  return {
    root,
    dataDir: path.join(root, "data"),
    indexPath: path.join(root, "data", "index.json"),
    topicsPath: path.join(root, "data", "topics.json"),
    readmePath: path.join(root, "README.md")
  }
})

const readIndexDocument = Effect.fn("readIndexDocument")(function*(indexPath: string) {
  const fs = yield* FileSystem.FileSystem
  const raw = yield* fs.readFileString(indexPath)
  return yield* Schema.decodeEffect(IndexDocumentJsonSchema)(raw)
})

const readIndexDocumentOptional = (indexPath: string) =>
  readIndexDocument(indexPath).pipe(Effect.orElseSucceed(() => null))

const writeIndexDocument = Effect.fn("writeIndexDocument")(function*(
  indexPath: string,
  dataDir: string,
  doc: IndexDocument
) {
  const fs = yield* FileSystem.FileSystem
  yield* fs.makeDirectory(dataDir, { recursive: true })
  const encoded = yield* Schema.encodeEffect(IndexDocumentJsonSchema)(doc)
  yield* fs.writeFileString(indexPath, `${encoded}\n`)
})

const cutoffFlag = Flag.String("cutoff").pipe(
  Flag.withDescription("Minimum inclusion score for active repositories"),
  Flag.withDefault(String(DEFAULT_INCLUSION_CUTOFF))
)

const modelFlag = Flag.String("model").pipe(
  Flag.withDescription("Optional AI model override for effect/ai classification"),
  Flag.optional
)

const allFlag = Flag.Boolean("all").pipe(
  Flag.withDescription("Force re-classification of all curated repositories"),
  Flag.withDefault(false)
)

const baseRefFlag = Flag.String("base").pipe(
  Flag.withDescription("Git ref to compare README.md against"),
  Flag.withDefault("HEAD")
)

const maxAddedFlag = Flag.String("max-added").pipe(
  Flag.withDescription("Maximum newly added repositories before routing to PR"),
  Flag.withDefault(String(DEFAULT_CHURN_THRESHOLDS.maxAdded))
)

const maxRemovedFlag = Flag.String("max-removed").pipe(
  Flag.withDescription("Maximum removed repositories before routing to PR"),
  Flag.withDefault(String(DEFAULT_CHURN_THRESHOLDS.maxRemoved))
)

const maxDropPercentFlag = Flag.String("max-drop-percent").pipe(
  Flag.withDescription("Maximum percentage drop in total repositories before routing to PR"),
  Flag.withDefault(String(DEFAULT_CHURN_THRESHOLDS.maxDropPercent))
)

const githubOutputFlag = Flag.String("github-output").pipe(
  Flag.withDescription("Optional path to write GitHub Actions outputs ($GITHUB_OUTPUT)"),
  Flag.optional
)

const parseNonNegativeNumber = (raw: string, fallback: number): number =>
  Option.match(Number.parse(raw), {
    onNone: () => fallback,
    onSome: (n) => (n >= 0 ? n : fallback)
  })

const parseCutoff = (raw: string): number => parseNonNegativeNumber(raw, DEFAULT_INCLUSION_CUTOFF)

const updateCmd = Command.make(
  "update",
  { cutoff: cutoffFlag, reclassifyAll: allFlag, model: modelFlag },
  Effect.fn("updateCmd")(function*({ cutoff, model, reclassifyAll }) {
    const paths = yield* resolveRepoPaths
    const minScore = parseCutoff(cutoff)
    const previousDoc = yield* readIndexDocumentOptional(paths.indexPath)
    const doc = yield* collectIndexDocument({ previousDoc })
    yield* writeIndexDocument(paths.indexPath, paths.dataDir, doc)

    const allRepos = rollupRepositories(doc.packages)
    const curated = selectCuratedRepositories(allRepos, minScore)
    yield* Console.log(
      `[score] ${curated.length}/${allRepos.length} repositories pass active & score >= ${minScore.toFixed(1)}`
    )

    const topics = yield* classifyRepositories({
      repos: curated,
      topicsPath: paths.topicsPath,
      forceAll: reclassifyAll,
      modelOverride: Option.getOrUndefined(model)
    })

    yield* renderArtifacts({
      doc,
      allRepos,
      topics,
      readmePath: paths.readmePath,
      cutoff: minScore
    })
  })
).pipe(
  Command.withDescription(
    "Refresh npm + GitHub data, classify new/changed curated repos with effect/ai, and regenerate README.md"
  )
)

const classifyCmd = Command.make(
  "classify",
  { all: allFlag, cutoff: cutoffFlag, model: modelFlag },
  Effect.fn("classifyCmd")(function*({ all, cutoff, model }) {
    const paths = yield* resolveRepoPaths
    const minScore = parseCutoff(cutoff)
    const doc = yield* readIndexDocument(paths.indexPath)
    const allRepos = rollupRepositories(doc.packages)
    const curated = selectCuratedRepositories(allRepos, minScore)

    const topics = yield* classifyRepositories({
      repos: curated,
      topicsPath: paths.topicsPath,
      forceAll: all,
      modelOverride: Option.getOrUndefined(model)
    })

    yield* renderArtifacts({
      doc,
      allRepos,
      topics,
      readmePath: paths.readmePath,
      cutoff: minScore
    })
  })
).pipe(
  Command.withDescription(
    "Classify curated repositories into topics using effect/ai (incremental by default; pass --all to reclassify everything)"
  )
)

const renderCmd = Command.make(
  "render",
  { cutoff: cutoffFlag },
  Effect.fn("renderCmd")(function*({ cutoff }) {
    const paths = yield* resolveRepoPaths
    const minScore = parseCutoff(cutoff)
    const doc = yield* readIndexDocument(paths.indexPath)
    const topics = yield* loadTopicsCache(paths.topicsPath)
    const allRepos = rollupRepositories(doc.packages)

    yield* renderArtifacts({
      doc,
      allRepos,
      topics,
      readmePath: paths.readmePath,
      cutoff: minScore
    })
  })
).pipe(
  Command.withDescription(
    "Render README.md from data/index.json and data/topics.json without network calls"
  )
)

const guardCmd = Command.make(
  "guard",
  {
    base: baseRefFlag,
    maxAdded: maxAddedFlag,
    maxRemoved: maxRemovedFlag,
    maxDropPercent: maxDropPercentFlag,
    model: modelFlag,
    githubOutput: githubOutputFlag
  },
  Effect.fn("guardCmd")(function*({ base, githubOutput, maxAdded, maxDropPercent, maxRemoved, model }) {
    const paths = yield* resolveRepoPaths
    const fs = yield* FileSystem.FileSystem
    const beforeReadme = yield* readGitFileAtRef(base, "README.md")
    const afterReadme = yield* fs.readFileString(paths.readmePath)

    const result = yield* evaluateReadmeGuard({
      beforeReadme,
      afterReadme,
      thresholds: {
        maxAdded: parseNonNegativeNumber(maxAdded, DEFAULT_CHURN_THRESHOLDS.maxAdded),
        maxRemoved: parseNonNegativeNumber(maxRemoved, DEFAULT_CHURN_THRESHOLDS.maxRemoved),
        maxDropPercent: parseNonNegativeNumber(maxDropPercent, DEFAULT_CHURN_THRESHOLDS.maxDropPercent)
      },
      modelOverride: Option.getOrUndefined(model)
    })

    const { analysis, decision, flaggedRepos, reasons, stage } = result
    yield* Console.log(
      `[guard] decision=${decision} stage=${stage} (+${analysis.added.length} / -${analysis.removed.length} / ~${analysis.modified.length}, ${analysis.beforeCount} -> ${analysis.afterCount})`
    )
    for (const reason of reasons) {
      yield* Console.log(`[guard] reason: ${reason}`)
    }
    if (flaggedRepos.length > 0) {
      yield* Console.log(`[guard] flagged: ${Array.join(flaggedRepos, ", ")}`)
    }
    if (Option.isSome(githubOutput) && githubOutput.value.length > 0) {
      yield* writeGithubOutputs(githubOutput.value, result)
    }
  })
).pipe(
  Command.withDescription(
    "Check README.md diff for churn anomalies and poisoning via deterministic + effect/ai guard"
  )
)

const rootCmd = Command.make("effect-universe").pipe(
  Command.withDescription("Automated Effect ecosystem repository index powered by Effect & effect/ai"),
  Command.withSubcommands([updateCmd, classifyCmd, renderCmd, guardCmd])
)

const BaseLayer = Layer.mergeAll(BunServices.layer, BunHttpClient.layer)
const MainLayer = Layer.mergeAll(Npm.layer, GitHub.layer).pipe(
  Layer.provideMerge(BaseLayer)
)

Command.run(rootCmd, { version: "0.1.0" }).pipe(
  Effect.provide(MainLayer),
  BunRuntime.runMain
)
