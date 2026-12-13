import { Array, Console, Effect, FileSystem, Order, String } from "effect"
import { type Topic, TOPIC_LABELS, type TopicCacheEntry } from "./Classifier.ts"
import type { IndexDocument } from "./Indexer.ts"
import { DEFAULT_INCLUSION_CUTOFF, type ScoredRepository, selectCuratedRepositories } from "./Scoring.ts"

function slugifyHeading(label: string): string {
  return String.replace(/\s/g, "-")(
    String.trim(String.replace(/[^a-z0-9\s-]/g, "")(String.toLowerCase(label)))
  )
}

function cleanText(raw: string): string {
  return String.trim(String.replace(/\|/g, "/")(String.replace(/\s+/g, " ")(raw)))
}

const compareRepoName: Order.Order<ScoredRepository> = (a, b) =>
  String.localeCompare(b.repoFull, [], { sensitivity: "base" })(a.repoFull)

interface TopicSection {
  readonly topic: Topic
  readonly label: string
  readonly items: ReadonlyArray<ScoredRepository>
}

const compareSection: Order.Order<TopicSection> = (a, b) => {
  if (a.topic === "other" && b.topic !== "other") return 1
  if (b.topic === "other" && a.topic !== "other") return -1
  return String.localeCompare(b.label)(a.label)
}

function formatRepoLine(
  repo: ScoredRepository,
  classification: TopicCacheEntry | undefined
): string {
  const pkgNames = Array.map(repo.packages, (p) => p.name)
  const pkgList = pkgNames.length <= 3
    ? Array.join(Array.map(pkgNames, (p) => `\`${p}\``), ", ")
    : `${Array.join(Array.map(Array.take(pkgNames, 2), (p) => `\`${p}\``), ", ")} +${pkgNames.length - 2} more`

  const candidateDesc = classification !== undefined && classification.summary.length > 0
    ? classification.summary
    : repo.githubDescription.length > 0
    ? repo.githubDescription
    : repo.flagship.description
  const summary = candidateDesc.length > 0
    ? String.slice(0, 150)(cleanText(candidateDesc))
    : ""
  const docs = repo.docsUrl !== null ? ` · [docs](${repo.docsUrl})` : ""
  const header = `- [**${repo.repoFull}**](${repo.url}) · ${pkgList}${docs}`

  return summary.length > 0 ? `${header}\\\n  ${summary}` : header
}

export interface RenderedReadme {
  readonly markdown: string
  readonly curatedCount: number
  readonly sectionCount: number
}

/**
 * Pure Markdown renderer for `README.md` (grouped by topic, sorted A-Z, zero public scores/ranks).
 */
export function renderReadme(options: {
  readonly doc: IndexDocument
  readonly allRepos: ReadonlyArray<ScoredRepository>
  readonly topics: Readonly<Record<string, TopicCacheEntry>>
  readonly cutoff?: number
}): RenderedReadme {
  const cutoff = options.cutoff ?? DEFAULT_INCLUSION_CUTOFF
  const curated = selectCuratedRepositories(options.allRepos, cutoff)

  const byTopic = new Map<Topic, Array<ScoredRepository>>()
  for (const repo of curated) {
    const topic: Topic = options.topics[repo.repoKey]?.topic ?? "other"
    const arr = byTopic.get(topic) ?? []
    arr.push(repo)
    byTopic.set(topic, arr)
  }

  const sections = Array.sort(
    Array.map(Array.fromIterable(byTopic.entries()), ([topic, items]): TopicSection => ({
      topic,
      label: TOPIC_LABELS[topic],
      items: Array.sort(items, compareRepoName)
    })),
    compareSection
  )

  const dateStr = String.slice(0, 10)(options.doc.generatedAt)
  const readmeLines: Array<string> = [
    "# Effect Universe",
    "",
    `Automated weekly index of active [Effect](https://effect.website) v4 libraries and tooling on npm (\`effect@${options.doc.effectContext.latestV4}\`).`,
    "",
    "> If you want a hand-curated list of talks, articles, and learning resources, see [Marve10s/awesome-effect](https://github.com/Marve10s/awesome-effect).",
    "",
    `**${curated.length} Repositories** · Updated ${dateStr} · [Methodology](./METHODOLOGY.md) · [Contributing](./CONTRIBUTING.md)`,
    "",
    "## Contents",
    "",
    ...Array.map(
      sections,
      (sec) => `- [${sec.label}](#${slugifyHeading(sec.label)}) (${sec.items.length})`
    ),
    ""
  ]

  for (const sec of sections) {
    readmeLines.push(
      `## ${sec.label}`,
      "",
      ...Array.map(sec.items, (r) => formatRepoLine(r, options.topics[r.repoKey])),
      ""
    )
  }

  return {
    markdown: Array.join(readmeLines, "\n"),
    curatedCount: curated.length,
    sectionCount: sections.length
  }
}

/**
 * Render and write `README.md` to disk.
 */
export const writeReadme = Effect.fn("writeReadme")(function*(options: {
  readonly doc: IndexDocument
  readonly allRepos: ReadonlyArray<ScoredRepository>
  readonly topics: Readonly<Record<string, TopicCacheEntry>>
  readonly readmePath: string
  readonly cutoff?: number
}) {
  const fs = yield* FileSystem.FileSystem
  const rendered = renderReadme(options)
  yield* fs.writeFileString(options.readmePath, rendered.markdown)
  yield* Console.log(
    `[render] Wrote ${options.readmePath} (${rendered.curatedCount} repositories across ${rendered.sectionCount} topics)`
  )
})
