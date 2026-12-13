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
 * Render `README.md` (grouped by topic, sorted A-Z, zero public scores/ranks)
 * and `data/llms.txt` (compact machine-readable summary for coding agents).
 */
export const renderArtifacts = Effect.fn("renderArtifacts")(function*(options: {
  readonly doc: IndexDocument
  readonly allRepos: ReadonlyArray<ScoredRepository>
  readonly topics: Readonly<Record<string, TopicCacheEntry>>
  readonly readmePath: string
  readonly llmsPath: string
  readonly cutoff?: number
}) {
  const fs = yield* FileSystem.FileSystem
  const cutoff = options.cutoff ?? DEFAULT_INCLUSION_CUTOFF
  const curated = selectCuratedRepositories(options.allRepos, cutoff)

  const v4AndTooling = Array.filter(curated, (r) => r.target !== "v3")
  const v3Repos = Array.sort(
    Array.filter(curated, (r) => r.target === "v3"),
    compareRepoName
  )

  const byTopic = new Map<Topic, Array<ScoredRepository>>()
  for (const repo of v4AndTooling) {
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
    `> An open, deterministic health & quality check decides inclusion (active maintenance + \`score >= ${
      cutoff.toFixed(1)
    }\`, monorepos rolled up into a single repository entry). Included repositories are grouped by topic and sorted **A–Z** — no public rankings or scores. See [METHODOLOGY.md](./METHODOLOGY.md) for details.`,
    ">",
    "> **Looking for a hand-curated list** covering talks, articles, learning resources, apps, and Effect implementations in other languages? Check out [**Marve10s/awesome-effect**](https://github.com/Marve10s/awesome-effect).",
    ">",
    "> **Want your library indexed?** Publish to npm with `effect` in `peerDependencies`, a GitHub `repository` URL, and `\"effect-ts\"` in `package.json` `keywords` — no PR needed. The index refreshes automatically every week.",
    "",
    `- **Active Effect v4 / tooling repositories:** ${v4AndTooling.length}`,
    `- **Active Effect v3 legacy repositories:** ${v3Repos.length}`,
    `- **Last updated:** ${dateStr} · **Agent export:** [\`data/llms.txt\`](./data/llms.txt)`,
    "",
    "## Contents",
    "",
    ...Array.map(
      sections,
      (sec) => `- [${sec.label}](#${slugifyHeading(sec.label)}) (${sec.items.length})`
    ),
    ...(v3Repos.length > 0
      ? [`- [Effect v3 (Active Legacy)](#effect-v3-active-legacy) (${v3Repos.length})`]
      : []),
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

  if (v3Repos.length > 0) {
    readmeLines.push(
      "## Effect v3 (Active Legacy)",
      "",
      "<details>",
      `<summary>Show ${v3Repos.length} active Effect v3 repositories</summary>`,
      "",
      ...Array.map(v3Repos, (r) => formatRepoLine(r, options.topics[r.repoKey])),
      "",
      "</details>",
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
    "bun run render            # re-render README.md and data/llms.txt from cached data",
    "```",
    ""
  )

  yield* fs.writeFileString(options.readmePath, Array.join(readmeLines, "\n"))

  const llmsLines: Array<string> = [
    `# Effect Universe — Automated Effect Ecosystem Index (effect@${options.doc.effectContext.latestV4})`,
    `# Generated: ${dateStr} | Active curated repositories: ${curated.length}`,
    "# Format: repo | packages | target | summary | docs",
    ""
  ]

  const formatLlmsRepo = (r: ScoredRepository, targetLabel: string): string => {
    const entry = options.topics[r.repoKey]
    const raw = entry !== undefined && entry.summary.length > 0
      ? entry.summary
      : r.githubDescription.length > 0
      ? r.githubDescription
      : r.flagship.description
    const summary = String.slice(0, 120)(cleanText(raw))
    const pkgs = Array.join(Array.map(Array.take(r.packages, 4), (p) => p.name), ", ")
    const docs = r.docsUrl !== null ? ` | ${r.docsUrl}` : ""
    return `- ${r.repoFull} | ${pkgs} | ${targetLabel} | ${summary}${docs}`
  }

  for (const sec of sections) {
    llmsLines.push(`## ${sec.label}`)
    for (const r of sec.items) {
      llmsLines.push(formatLlmsRepo(r, r.target))
    }
    llmsLines.push("")
  }

  if (v3Repos.length > 0) {
    llmsLines.push("## Effect v3 (Active Legacy)")
    for (const r of v3Repos) {
      llmsLines.push(formatLlmsRepo(r, "v3"))
    }
    llmsLines.push("")
  }

  yield* fs.writeFileString(options.llmsPath, Array.join(llmsLines, "\n"))
  yield* Console.log(
    `[render] Wrote ${options.readmePath} (${v4AndTooling.length} v4/tooling across ${sections.length} topics + ${v3Repos.length} v3) and ${options.llmsPath}`
  )
})
