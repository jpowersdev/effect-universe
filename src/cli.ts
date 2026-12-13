import { BunHttpClient, BunRuntime, BunServices } from "@effect/platform-bun";
import { Console, Effect, FileSystem, Layer, Option, Path, Schema } from "effect";
import { Command, Flag } from "effect/cli";
import { classifyRepositories, loadTopicsCache } from "./classify.ts";
import { collectIndexDocument, loadSeedsFile } from "./collect.ts";
import { renderArtifacts } from "./render.ts";
import { type IndexDocument, IndexDocumentSchema } from "./schema.ts";
import {
  DEFAULT_INCLUSION_CUTOFF,
  rollupRepositories,
  selectCuratedRepositories,
} from "./score.ts";

const resolveRepoPaths = Effect.gen(function* () {
  const path = yield* Path.Path;
  const root = process.cwd();
  return {
    root,
    seedsPath: path.join(root, "seeds.json"),
    dataDir: path.join(root, "data"),
    indexPath: path.join(root, "data", "index.json"),
    topicsPath: path.join(root, "data", "topics.json"),
    llmsPath: path.join(root, "data", "llms.txt"),
    readmePath: path.join(root, "README.md"),
  };
});

const readIndexDocument = (indexPath: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const raw = yield* fs.readFileString(indexPath);
    return yield* Schema.decodeUnknownEffect(Schema.fromJsonString(IndexDocumentSchema))(raw);
  });

const writeIndexDocument = (indexPath: string, dataDir: string, doc: IndexDocument) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    yield* fs.makeDirectory(dataDir, { recursive: true });
    yield* fs.writeFileString(indexPath, JSON.stringify(doc, null, 2) + "\n");
  });

const cutoffFlag = Flag.String("cutoff").pipe(
  Flag.withDescription("Minimum inclusion score for active repositories"),
  Flag.withDefault(String(DEFAULT_INCLUSION_CUTOFF))
);

const modelFlag = Flag.String("model").pipe(
  Flag.withDescription("Optional AI model override for effect/ai classification"),
  Flag.optional
);

const allFlag = Flag.Boolean("all").pipe(
  Flag.withDescription("Force re-classification of all curated repositories"),
  Flag.withDefault(false)
);

const parseCutoff = (raw: string): number => {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_INCLUSION_CUTOFF;
};

const updateCmd = Command.make(
  "update",
  { cutoff: cutoffFlag, reclassifyAll: allFlag, model: modelFlag },
  ({ cutoff, reclassifyAll, model }) =>
    Effect.gen(function* () {
      const paths = yield* resolveRepoPaths;
      const minScore = parseCutoff(cutoff);
      const doc = yield* collectIndexDocument({ seedsPath: paths.seedsPath });
      yield* writeIndexDocument(paths.indexPath, paths.dataDir, doc);

      const seeds = yield* loadSeedsFile(paths.seedsPath);
      const allRepos = rollupRepositories(doc.packages);
      const curated = selectCuratedRepositories(allRepos, minScore);
      yield* Console.log(
        `[score] ${curated.length}/${allRepos.length} repositories pass active & score >= ${minScore.toFixed(1)}`
      );

      const topics = yield* classifyRepositories({
        repos: curated,
        topicsPath: paths.topicsPath,
        topicOverrides: seeds.topicOverrides,
        forceAll: reclassifyAll,
        modelOverride: Option.getOrUndefined(model),
      });

      yield* renderArtifacts({
        doc,
        allRepos,
        topics,
        readmePath: paths.readmePath,
        llmsPath: paths.llmsPath,
        cutoff: minScore,
      });
    })
).pipe(
  Command.withDescription(
    "Refresh npm + GitHub data, classify new/changed curated repos with effect/ai, and regenerate README.md"
  )
);

const classifyCmd = Command.make(
  "classify",
  { all: allFlag, cutoff: cutoffFlag, model: modelFlag },
  ({ all, cutoff, model }) =>
    Effect.gen(function* () {
      const paths = yield* resolveRepoPaths;
      const minScore = parseCutoff(cutoff);
      const doc = yield* readIndexDocument(paths.indexPath);
      const seeds = yield* loadSeedsFile(paths.seedsPath);
      const allRepos = rollupRepositories(doc.packages);
      const curated = selectCuratedRepositories(allRepos, minScore);

      const topics = yield* classifyRepositories({
        repos: curated,
        topicsPath: paths.topicsPath,
        topicOverrides: seeds.topicOverrides,
        forceAll: all,
        modelOverride: Option.getOrUndefined(model),
      });

      yield* renderArtifacts({
        doc,
        allRepos,
        topics,
        readmePath: paths.readmePath,
        llmsPath: paths.llmsPath,
        cutoff: minScore,
      });
    })
).pipe(
  Command.withDescription(
    "Classify curated repositories into topics using effect/ai (incremental by default; pass --all to reclassify everything)"
  )
);

const renderCmd = Command.make(
  "render",
  { cutoff: cutoffFlag },
  ({ cutoff }) =>
    Effect.gen(function* () {
      const paths = yield* resolveRepoPaths;
      const minScore = parseCutoff(cutoff);
      const doc = yield* readIndexDocument(paths.indexPath);
      const topics = yield* loadTopicsCache(paths.topicsPath);
      const allRepos = rollupRepositories(doc.packages);

      yield* renderArtifacts({
        doc,
        allRepos,
        topics,
        readmePath: paths.readmePath,
        llmsPath: paths.llmsPath,
        cutoff: minScore,
      });
    })
).pipe(
  Command.withDescription(
    "Render README.md and data/llms.txt from data/index.json and data/topics.json without network calls"
  )
);

const rootCmd = Command.make("effect-universe").pipe(
  Command.withDescription("Automated Effect ecosystem repository index powered by Effect & effect/ai"),
  Command.withSubcommands([updateCmd, classifyCmd, renderCmd])
);

const MainLayer = Layer.mergeAll(BunServices.layer, BunHttpClient.layer);

Command.run(rootCmd, { version: "0.1.0" }).pipe(
  Effect.provide(MainLayer),
  BunRuntime.runMain
);
