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
  const desc = candidateDesc.length > 0
    ? ` — ${String.slice(0, 150)(cleanText(candidateDesc))}`
    : ""
  const docs = repo.docsUrl !== null ? ` · [docs](${repo.docsUrl})` : ""

  return `- [**${repo.repoFull}**](${repo.url})${desc} (${pkgList}${docs})`
}

/**
 * Render `README.md` (grouped by topic, sorted A-Z, zero public scores/ranks).
 */
export const renderArtifacts = Effect.fn("renderArtifacts")(function*(options: {
  readonly doc: IndexDocument
  readonly allRepos: ReadonlyArray<ScoredRepository>
  readonly topics: Readonly<Record<string, TopicCacheEntry>>
  readonly readmePath: string
  readonly cutoff?: number
}) {
  const fs = yield* FileSystem.FileSystem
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
    `> Automated, live-updated index of active TypeScript/npm community repositories in the [Effect](https://effect.website) ecosystem (evaluated against \`effect@${options.doc.effectContext.latestV4}\`).`,
    ">",
    `> An open, deterministic health & quality check decides inclusion (active Effect v4 / tooling maintenance + \`score >= ${
      cutoff.toFixed(1)
    }\`, monorepos rolled up into a single repository entry). Included repositories are grouped by topic and sorted **A–Z** — no public rankings or scores. See [METHODOLOGY.md](./METHODOLOGY.md) for details.`,
    ">",
    "> **Looking for a hand-curated list** covering talks, articles, learning resources, apps, and Effect implementations in other languages? Check out [**Marve10s/awesome-effect**](https://github.com/Marve10s/awesome-effect).",
    ">",
    "> **Want your library indexed?** Publish to npm with `effect` in `peerDependencies`, a GitHub `repository` URL, and `\"effect-ts\"` in `package.json` `keywords` — no PR needed. The index refreshes automatically every week.",
    "",
    `- **Active Effect v4 / tooling repositories:** ${curated.length}`,
    `- **Last updated:** ${dateStr}`,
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

  readmeLines.push(
    "---",
    "",
    "## Regenerating Locally",
    "",
    "```bash",
    "bun install",
    "bun run update            # refresh npm + GitHub data, classify new/changed repos, render README.md",
    "bun run classify -- --all # re-run effect/ai topic classification across all curated repos",
    "bun run render            # re-render README.md from cached data",
    "```",
    ""
  )

  yield* fs.writeFileString(options.readmePath, Array.join(readmeLines, "\n"))
  yield* Console.log(
    `[render] Wrote ${options.readmePath} (${curated.length} repositories across ${sections.length} topics)`
  )
})
