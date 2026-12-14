import { Array, Console, Effect, FileSystem, Number, Option, Order, String } from "effect"
import { type Topic, TOPIC_LABELS, type TopicCacheEntry } from "./Classifier.ts"
import type { IndexDocument } from "./Indexer.ts"
import { DEFAULT_INCLUSION_CUTOFF, type ScoredRepository, selectCuratedRepositories } from "./Scoring.ts"

function slugifyHeading(label: string): string {
  return String.replace(/\s/g, "-")(
    String.trim(String.replace(/[^a-z0-9\s-]/g, "")(String.toLowerCase(label)))
  )
}

const RAW_SUMMARY_URL_RE = /\bhttps?:\/\/\S+/gi

function cleanText(raw: string): string {
  const withoutUrls = String.replace(RAW_SUMMARY_URL_RE, "")(raw)
  const chars: Array<string> = []
  for (let i = 0; i < withoutUrls.length; i++) {
    const codeOpt = String.charCodeAt(i)(withoutUrls)
    if (Option.isNone(codeOpt)) continue
    const code = codeOpt.value
    const isHidden = Number.between({ minimum: 0x200b, maximum: 0x200f })(code) ||
      Number.between({ minimum: 0x202a, maximum: 0x202e })(code) ||
      Number.between({ minimum: 0x2066, maximum: 0x2069 })(code) ||
      code === 0xfeff ||
      Number.between({ minimum: 0x00, maximum: 0x08 })(code) ||
      Number.between({ minimum: 0x0b, maximum: 0x1f })(code) ||
      code === 0x7f
    if (!isHidden) {
      chars.push(withoutUrls[i] ?? "")
    }
  }
  return String.trim(String.replace(/\|/g, "/")(String.replace(/\s+/g, " ")(Array.join(chars, ""))))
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

const MAX_HEADER_VISUAL_WIDTH = 90
const MAX_DISPLAYED_PACKAGES = 3
const CODE_PILL_VISUAL_PADDING = 2

/**
 * Format a repository's npm package list so the rendered header line
 * (`repo · pkg1, pkg2 +N more · docs`) fits comfortably on a single GitHub line.
 */
export function formatPackageList(options: {
  readonly repoFull: string
  readonly packageNames: ReadonlyArray<string>
  readonly hasDocs: boolean
  readonly maxWidth?: number
}): string {
  const { hasDocs, packageNames, repoFull } = options
  if (packageNames.length === 0) return ""

  const maxWidth = options.maxWidth ?? MAX_HEADER_VISUAL_WIDTH
  const prefixWidth = repoFull.length + 3 // " · "
  const docsWidth = hasDocs ? 7 : 0 // " · docs"
  const maxShown = Math.min(MAX_DISPLAYED_PACKAGES, packageNames.length)

  for (let count = maxShown; count >= 1; count--) {
    const shown = Array.take(packageNames, count)
    const remaining = packageNames.length - count
    const moreSuffix = remaining > 0 ? ` +${remaining} more` : ""
    const visibleWidth = prefixWidth +
      Array.join(shown, ", ").length +
      moreSuffix.length +
      docsWidth
    const weightedWidth = visibleWidth + count * CODE_PILL_VISUAL_PADDING

    if (weightedWidth <= maxWidth || count === 1) {
      const formatted = Array.join(Array.map(shown, (p) => `\`${p}\``), ", ")
      return `${formatted}${moreSuffix}`
    }
  }

  return ""
}

function formatRepoLine(
  repo: ScoredRepository,
  classification: TopicCacheEntry | undefined
): string {
  const pkgList = formatPackageList({
    repoFull: repo.repoFull,
    packageNames: Array.map(repo.packages, (p) => p.name),
    hasDocs: repo.docsUrl !== null
  })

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
  readonly previouslyCuratedRepoKeys?: ReadonlySet<string> | undefined
}): RenderedReadme {
  const cutoff = options.cutoff ?? DEFAULT_INCLUSION_CUTOFF
  const curated = selectCuratedRepositories(options.allRepos, cutoff, {
    previouslyCuratedRepoKeys: options.previouslyCuratedRepoKeys
  })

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
    `Automated weekly community index of active [Effect](https://effect.website) v4 libraries and tooling on npm (\`effect@${options.doc.effectContext.latestV4}\`).`,
    "",
    "> If you want a hand-curated list of talks, articles, and learning resources, see [Marve10s/awesome-effect](https://github.com/Marve10s/awesome-effect).",
    "",
    `**${curated.length} Repositories** · Updated ${dateStr} · [Methodology](./METHODOLOGY.md) · [Contributing](./CONTRIBUTING.md) · [Catalog JSON](./data/catalog.json) · [llms.txt](./llms.txt)`,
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
    "_Effect Universe is an independent community project and is not affiliated with or endorsed by Effectful Technologies._",
    ""
  )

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
  readonly previouslyCuratedRepoKeys?: ReadonlySet<string> | undefined
}) {
  const fs = yield* FileSystem.FileSystem
  const rendered = renderReadme(options)
  yield* fs.writeFileString(options.readmePath, rendered.markdown)
  yield* Console.log(
    `[render] Wrote ${options.readmePath} (${rendered.curatedCount} repositories across ${rendered.sectionCount} topics)`
  )
})
