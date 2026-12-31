import { BunHttpClient, BunRuntime, BunServices } from "@effect/platform-bun"
import { Array, Console, Effect, FileSystem, Layer, Option, Path, Schema } from "effect"
import { Command, Flag } from "effect/cli"
import { Ai } from "./Ai.ts"
import { readCatalogRepoKeysOptional, writeCatalog } from "./Catalog.ts"
import { classifyRepositories, readTopicsCache } from "./Classifier.ts"
import { GitHub } from "./GitHub.ts"
import { DEFAULT_CHURN_THRESHOLDS, evaluateReadmeGuard, readGitFileAtRef, writeGitHubOutputs } from "./Guard.ts"
import {
  collectInventory,
  type CollectionReport,
  CollectionReportSchema,
  type IndexDocument,
  IndexDocumentSchema,
  type ReleasesDocument,
  ReleasesDocumentSchema
} from "./Indexer.ts"
import { Npm } from "./Npm.ts"
import { writeReadme } from "./Renderer.ts"
import { DEFAULT_INCLUSION_CUTOFF, rollupRepositories, selectCuratedRepositories } from "./Scoring.ts"

const IndexDocumentJsonSchema = Schema.fromJsonString(IndexDocumentSchema, { space: 2 })
const ReleasesDocumentJsonSchema = Schema.fromJsonString(ReleasesDocumentSchema, { space: 2 })
const CollectionReportJsonSchema = Schema.fromJsonString(CollectionReportSchema, { space: 2 })

const resolveRepoPaths = Effect.gen(function*() {
  const path = yield* Path.Path
  const root = process.cwd()
  return {
    root,
    dataDir: path.join(root, "data"),
    indexPath: path.join(root, "data", "index.json"),
    releasesPath: path.join(root, "data", "releases.json"),
    topicsPath: path.join(root, "data", "topics.json"),
    catalogPath: path.join(root, "data", "catalog.json"),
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

const readReleasesDocumentOptional = Effect.fn("readReleasesDocumentOptional")(function*(releasesPath: string) {
  const fs = yield* FileSystem.FileSystem
  if (!(yield* fs.exists(releasesPath))) return null
  const raw = yield* fs.readFileString(releasesPath)
  return yield* Schema.decodeEffect(ReleasesDocumentJsonSchema)(raw)
})

const writeInventory = Effect.fn("writeInventory")(function*(
  paths: { readonly dataDir: string; readonly indexPath: string; readonly releasesPath: string },
  inventory: { readonly index: IndexDocument; readonly releases: ReleasesDocument }
) {
  const fs = yield* FileSystem.FileSystem
  const indexJson = yield* Schema.encodeEffect(IndexDocumentJsonSchema)(inventory.index)
  const releasesJson = yield* Schema.encodeEffect(ReleasesDocumentJsonSchema)(inventory.releases)
  yield* fs.makeDirectory(paths.dataDir, { recursive: true })
  yield* fs.writeFileString(paths.indexPath, `${indexJson}\n`)
  yield* fs.writeFileString(paths.releasesPath, `${releasesJson}\n`)
})

const writeCollectionReport = Effect.fn("writeCollectionReport")(function*(
  reportPath: string,
  report: CollectionReport
) {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  yield* fs.makeDirectory(path.dirname(reportPath), { recursive: true })
  const encoded = yield* Schema.encodeEffect(CollectionReportJsonSchema)(report)
  yield* fs.writeFileString(reportPath, `${encoded}\n`)
  yield* Console.log(
    `[report] Wrote ${reportPath} (rejected=${report.counts.stage1Rejected}, deferred=${report.counts.stage1Deferred}, stage2Failed=${report.counts.stage2Failed})`
  )
})

const nonNegativeFilter = Flag.filter(
  (n: number) => n >= 0,
  (n) => `Expected a non-negative number, got ${n}`
)

const cutoffFlag = Flag.Finite("cutoff").pipe(
  Flag.withDescription("Minimum inclusion score for active repositories"),
  nonNegativeFilter,
  Flag.withDefault(DEFAULT_INCLUSION_CUTOFF)
)

const modelFlag = Flag.String("model").pipe(
  Flag.withDescription("Optional AI model override for effect/ai calls"),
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

const maxAddedFlag = Flag.Int("max-added").pipe(
  Flag.withDescription("Minimum limit on newly added repositories before routing to PR"),
  nonNegativeFilter,
  Flag.withDefault(DEFAULT_CHURN_THRESHOLDS.maxAdded)
)

const maxAddedPercentFlag = Flag.Finite("max-added-percent").pipe(
  Flag.withDescription(
    "Limit on newly added repositories as a percentage of the current catalog (the larger of this and --max-added applies)"
  ),
  nonNegativeFilter,
  Flag.withDefault(DEFAULT_CHURN_THRESHOLDS.maxAddedPercent)
)

const maxRemovedFlag = Flag.Int("max-removed").pipe(
  Flag.withDescription("Maximum removed repositories before routing to PR"),
  nonNegativeFilter,
  Flag.withDefault(DEFAULT_CHURN_THRESHOLDS.maxRemoved)
)

const maxDropPercentFlag = Flag.Finite("max-drop-percent").pipe(
  Flag.withDescription("Maximum percentage drop in total repositories before routing to PR"),
  nonNegativeFilter,
  Flag.withDefault(DEFAULT_CHURN_THRESHOLDS.maxDropPercent)
)

const githubOutputFlag = Flag.String("github-output").pipe(
  Flag.withDescription("Optional path to write GitHub Actions outputs ($GITHUB_OUTPUT)"),
  Flag.optional
)

const reportPathFlag = Flag.String("report-path").pipe(
  Flag.withDescription("Optional path to write a JSON collection report (accepted/rejected/deferred candidates)"),
  Flag.optional
)

const updateCmd = Command.make(
  "update",
  { cutoff: cutoffFlag, reclassifyAll: allFlag, model: modelFlag, reportPath: reportPathFlag },
  Effect.fn("updateCmd")(function*({ cutoff, model, reclassifyAll, reportPath }) {
    const paths = yield* resolveRepoPaths
    const previousDoc = yield* readIndexDocumentOptional(paths.indexPath)
    const previousReleases = yield* readReleasesDocumentOptional(paths.releasesPath)
    const previouslyCuratedRepoKeys = yield* readCatalogRepoKeysOptional(paths.catalogPath)
    let capturedReport: CollectionReport | null = null
    const inventory = yield* collectInventory({
      previousDoc,
      previousReleases,
      onReport: Option.isSome(reportPath)
        ? (report) =>
          Effect.sync(() => {
            capturedReport = report
          })
        : undefined
    })
    yield* writeInventory(paths, inventory)
    const doc = inventory.index
    if (Option.isSome(reportPath) && capturedReport !== null) {
      yield* writeCollectionReport(reportPath.value, capturedReport)
    }

    const allRepos = rollupRepositories(doc.packages)
    const curated = selectCuratedRepositories(allRepos, cutoff, { previouslyCuratedRepoKeys })
    yield* Console.log(
      `[score] ${curated.length}/${allRepos.length} repositories pass active & score >= ${
        cutoff.toFixed(1)
      } (hysteresis -0.5 for listed repos)`
    )

    const topics = yield* classifyRepositories({
      repos: curated,
      topicsPath: paths.topicsPath,
      forceAll: reclassifyAll,
      modelOverride: Option.getOrUndefined(model)
    })

    yield* writeReadme({
      doc,
      allRepos,
      topics,
      readmePath: paths.readmePath,
      cutoff,
      previouslyCuratedRepoKeys
    })

    yield* writeCatalog({
      doc,
      allRepos,
      topics,
      catalogPath: paths.catalogPath,
      cutoff,
      previouslyCuratedRepoKeys
    })
  })
).pipe(
  Command.withDescription(
    "Refresh npm + GitHub data, classify new/changed curated repos with effect/ai, and regenerate README.md + data/catalog.json"
  )
)

const classifyCmd = Command.make(
  "classify",
  { all: allFlag, cutoff: cutoffFlag, model: modelFlag },
  Effect.fn("classifyCmd")(function*({ all, cutoff, model }) {
    const paths = yield* resolveRepoPaths
    const doc = yield* readIndexDocument(paths.indexPath)
    const previouslyCuratedRepoKeys = yield* readCatalogRepoKeysOptional(paths.catalogPath)
    const allRepos = rollupRepositories(doc.packages)
    const curated = selectCuratedRepositories(allRepos, cutoff, { previouslyCuratedRepoKeys })

    const topics = yield* classifyRepositories({
      repos: curated,
      topicsPath: paths.topicsPath,
      forceAll: all,
      modelOverride: Option.getOrUndefined(model)
    })

    yield* writeReadme({
      doc,
      allRepos,
      topics,
      readmePath: paths.readmePath,
      cutoff,
      previouslyCuratedRepoKeys
    })

    yield* writeCatalog({
      doc,
      allRepos,
      topics,
      catalogPath: paths.catalogPath,
      cutoff,
      previouslyCuratedRepoKeys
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
    const doc = yield* readIndexDocument(paths.indexPath)
    const previouslyCuratedRepoKeys = yield* readCatalogRepoKeysOptional(paths.catalogPath)
    const topics = yield* readTopicsCache(paths.topicsPath)
    const allRepos = rollupRepositories(doc.packages)

    yield* writeReadme({
      doc,
      allRepos,
      topics,
      readmePath: paths.readmePath,
      cutoff,
      previouslyCuratedRepoKeys
    })

    yield* writeCatalog({
      doc,
      allRepos,
      topics,
      catalogPath: paths.catalogPath,
      cutoff,
      previouslyCuratedRepoKeys
    })
  })
).pipe(
  Command.withDescription(
    "Render README.md and data/catalog.json from data/index.json and data/topics.json without network calls"
  )
)

const guardCmd = Command.make(
  "guard",
  {
    base: baseRefFlag,
    maxAdded: maxAddedFlag,
    maxAddedPercent: maxAddedPercentFlag,
    maxRemoved: maxRemovedFlag,
    maxDropPercent: maxDropPercentFlag,
    model: modelFlag,
    githubOutput: githubOutputFlag
  },
  Effect.fn("guardCmd")(
    function*({ base, githubOutput, maxAdded, maxAddedPercent, maxDropPercent, maxRemoved, model }) {
      const paths = yield* resolveRepoPaths
      const fs = yield* FileSystem.FileSystem
      const beforeReadme = yield* readGitFileAtRef(base, "README.md")
      const afterReadme = yield* fs.readFileString(paths.readmePath)

      const result = yield* evaluateReadmeGuard({
        beforeReadme,
        afterReadme,
        thresholds: {
          maxAdded,
          maxAddedPercent,
          maxRemoved,
          maxDropPercent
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
        yield* writeGitHubOutputs(githubOutput.value, result)
      }
    }
  )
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
const MainLayer = Layer.mergeAll(Npm.layer, GitHub.layer, Ai.layer).pipe(
  Layer.provideMerge(BaseLayer)
)

Command.run(rootCmd, { version: "0.1.0" }).pipe(
  Effect.provide(MainLayer),
  BunRuntime.runMain
)
