import { Array, Console, Effect, FileSystem, Order, Schema, String } from "effect"
import { type Topic, TOPIC_LABELS, type TopicCacheEntry, TopicSchema } from "./Classifier.ts"
import type { IndexDocument } from "./Indexer.ts"
import { DEFAULT_INCLUSION_CUTOFF, type ScoredRepository, selectCuratedRepositories } from "./Scoring.ts"

export const CatalogPackageSchema = Schema.Struct({
  name: Schema.String,
  version: Schema.String,
  distTag: Schema.optional(Schema.String),
  effectRange: Schema.NullOr(Schema.String),
  effectDepKind: Schema.String,
  latestPublishedAt: Schema.String
})
export type CatalogPackage = typeof CatalogPackageSchema.Type

export const CatalogRepositorySchema = Schema.Struct({
  repo: Schema.String,
  url: Schema.String,
  docsUrl: Schema.NullOr(Schema.String),
  topic: TopicSchema,
  topicLabel: Schema.String,
  summary: Schema.String,
  details: Schema.optional(Schema.String),
  packages: Schema.Array(CatalogPackageSchema)
})
export type CatalogRepository = typeof CatalogRepositorySchema.Type

export const CatalogDocumentSchema = Schema.Struct({
  generatedAt: Schema.String,
  effectLatestV4: Schema.String,
  repositoryCount: Schema.Finite,
  repositories: Schema.Array(CatalogRepositorySchema)
})
export type CatalogDocument = typeof CatalogDocumentSchema.Type

const CatalogDocumentJsonSchema = Schema.fromJsonString(CatalogDocumentSchema, { space: 2 })

function cleanText(raw: string): string {
  return String.trim(String.replace(/\s+/g, " ")(raw))
}

const compareCatalogRepository: Order.Order<CatalogRepository> = (a, b) => {
  if (a.topic === "other" && b.topic !== "other") return 1
  if (b.topic === "other" && a.topic !== "other") return -1
  const topicCmp = String.localeCompare(b.topicLabel)(a.topicLabel)
  if (topicCmp !== 0) return topicCmp
  return String.localeCompare(b.repo, [], { sensitivity: "base" })(a.repo)
}

/**
 * Pure builder for the curated agent-facing `data/catalog.json` document
 * (active Effect v4 repositories only, grouped by topic A-Z, zero public scores/ranks).
 */
export function buildCatalogDocument(options: {
  readonly doc: IndexDocument
  readonly allRepos: ReadonlyArray<ScoredRepository>
  readonly topics: Readonly<Record<string, TopicCacheEntry>>
  readonly cutoff?: number
  readonly previouslyCuratedRepoKeys?: ReadonlySet<string> | undefined
}): CatalogDocument {
  const cutoff = options.cutoff ?? DEFAULT_INCLUSION_CUTOFF
  const curated = selectCuratedRepositories(options.allRepos, cutoff, {
    previouslyCuratedRepoKeys: options.previouslyCuratedRepoKeys
  })

  const repositories = Array.sort(
    Array.map(curated, (repo): CatalogRepository => {
      const classification = options.topics[repo.repoKey]
      const topic: Topic = classification?.topic ?? "other"
      const candidateDesc = classification !== undefined && classification.summary.length > 0
        ? classification.summary
        : repo.githubDescription.length > 0
        ? repo.githubDescription
        : repo.flagship.description
      const summary = candidateDesc.length > 0
        ? String.slice(0, 150)(cleanText(candidateDesc))
        : ""
      const details = classification?.details !== undefined && classification.details.length > 0
        ? cleanText(classification.details)
        : undefined

      const packages: Array<CatalogPackage> = Array.map(repo.packages, (pkg) => ({
        name: pkg.name,
        version: pkg.latestVersion,
        ...(pkg.distTag !== undefined && pkg.distTag !== "latest" ? { distTag: pkg.distTag } : {}),
        effectRange: pkg.effectRange,
        effectDepKind: pkg.effectDepKind,
        latestPublishedAt: pkg.latestPublishedAt
      }))

      return {
        repo: repo.repoFull,
        url: repo.url,
        docsUrl: repo.docsUrl,
        topic,
        topicLabel: TOPIC_LABELS[topic],
        summary,
        ...(details !== undefined ? { details } : {}),
        packages
      }
    }),
    compareCatalogRepository
  )

  return {
    generatedAt: options.doc.generatedAt,
    effectLatestV4: options.doc.effectContext.latestV4,
    repositoryCount: repositories.length,
    repositories
  }
}

export const readCatalogRepoKeysOptional = (catalogPath: string) =>
  Effect.gen(function*() {
    const fs = yield* FileSystem.FileSystem
    const raw = yield* fs.readFileString(catalogPath)
    const doc = yield* Schema.decodeEffect(CatalogDocumentJsonSchema)(raw)
    return new Set(Array.map(doc.repositories, (r) => String.toLowerCase(r.repo)))
  }).pipe(Effect.orElseSucceed(() => new Set<string>()))

/**
 * Build and write `data/catalog.json` to disk.
 */
export const writeCatalog = Effect.fn("writeCatalog")(function*(options: {
  readonly doc: IndexDocument
  readonly allRepos: ReadonlyArray<ScoredRepository>
  readonly topics: Readonly<Record<string, TopicCacheEntry>>
  readonly catalogPath: string
  readonly cutoff?: number
  readonly previouslyCuratedRepoKeys?: ReadonlySet<string> | undefined
}) {
  const fs = yield* FileSystem.FileSystem
  const catalog = buildCatalogDocument(options)
  const encoded = yield* Schema.encodeEffect(CatalogDocumentJsonSchema)(catalog)
  yield* fs.writeFileString(options.catalogPath, `${encoded}\n`)
  yield* Console.log(
    `[render] Wrote ${options.catalogPath} (${catalog.repositoryCount} curated repositories)`
  )
})
