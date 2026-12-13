import { Console, Effect, FileSystem } from "effect";
import {
  type IndexDocument,
  type ScoredRepository,
  TOPIC_LABELS,
  type Topic,
  type TopicCacheEntry,
} from "./schema.ts";
import { DEFAULT_INCLUSION_CUTOFF, selectCuratedRepositories } from "./score.ts";

function slugifyHeading(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s/g, "-");
}

function cleanText(raw: string): string {
  return raw.replace(/\s+/g, " ").replace(/\|/g, "/").trim();
}

function formatRepoLine(
  repo: ScoredRepository,
  classification: TopicCacheEntry | undefined
): string {
  const pkgNames = repo.packages.map((p) => p.name);
  const pkgList =
    pkgNames.length <= 3
      ? pkgNames.map((p) => `\`${p}\``).join(", ")
      : `${pkgNames
          .slice(0, 2)
          .map((p) => `\`${p}\``)
          .join(", ")} +${pkgNames.length - 2} more`;

  const rawDesc =
    classification?.summary ||
    repo.githubDescription ||
    repo.flagship.description ||
    "";
  const desc = rawDesc ? ` — ${cleanText(rawDesc).slice(0, 150)}` : "";
  const docs = repo.docsUrl ? ` · [docs](${repo.docsUrl})` : "";

  return `- [**${repo.repoFull}**](${repo.url})${desc} (${pkgList}${docs})`;
}

/**
 * Render `README.md` (classic Awesome list: grouped by topic, sorted A-Z, zero public scores/ranks)
 * and `data/llms.txt` (compact machine-readable summary for coding agents).
 */
export const renderArtifacts = (options: {
  readonly doc: IndexDocument;
  readonly allRepos: ReadonlyArray<ScoredRepository>;
  readonly topics: Readonly<Record<string, TopicCacheEntry>>;
  readonly readmePath: string;
  readonly llmsPath: string;
  readonly cutoff?: number;
}) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const cutoff = options.cutoff ?? DEFAULT_INCLUSION_CUTOFF;
    const curated = selectCuratedRepositories(options.allRepos, cutoff);

    const v4AndTooling = curated.filter((r) => r.target !== "v3");
    const v3Repos = curated
      .filter((r) => r.target === "v3")
      .sort((a, b) => a.repoFull.localeCompare(b.repoFull, undefined, { sensitivity: "base" }));

    const byTopic = new Map<Topic, ScoredRepository[]>();
    for (const repo of v4AndTooling) {
      const topic: Topic = options.topics[repo.repoKey]?.topic ?? "other";
      const arr = byTopic.get(topic) ?? [];
      arr.push(repo);
      byTopic.set(topic, arr);
    }

    const sections = [...byTopic.entries()]
      .map(([topic, items]) => ({
        topic,
        label: TOPIC_LABELS[topic],
        items: items.sort((a, b) =>
          a.repoFull.localeCompare(b.repoFull, undefined, { sensitivity: "base" })
        ),
      }))
      .sort((a, b) => {
        if (a.topic === "other") return 1;
        if (b.topic === "other") return -1;
        return a.label.localeCompare(b.label);
      });

    const readmeLines: string[] = [
      "# Effect Universe",
      "",
      `> Automated, live-updated index of active TypeScript/npm community repositories in the [Effect](https://effect.website) ecosystem (evaluated against \`effect@${options.doc.effectContext.latestV4}\`).`,
      ">",
      `> An open, deterministic health & quality check decides inclusion (active maintenance + \`score >= ${cutoff.toFixed(1)}\`, monorepos rolled up into a single repository entry). Included repositories are grouped by topic and sorted **A–Z** — no public rankings or scores. See [METHODOLOGY.md](./METHODOLOGY.md) for details.`,
      ">",
      "> **Looking for a hand-curated list** covering talks, articles, learning resources, apps, and Effect implementations in other languages? Check out [**Marve10s/awesome-effect**](https://github.com/Marve10s/awesome-effect).",
      ">",
      "> **Missing an npm library?** Open a 1-line PR adding its package name to [`seeds.json`](./seeds.json) so the indexer evaluates it (seeded packages still go through the same Effect compatibility, staleness, and inclusion checks). You can also add a `topicOverrides` entry there if a repository belongs in a different section.",
      "",
      `- **Active Effect v4 / tooling repositories:** ${v4AndTooling.length}`,
      `- **Active Effect v3 legacy repositories:** ${v3Repos.length}`,
      `- **Last updated:** ${options.doc.generatedAt.slice(0, 10)} · **Agent export:** [\`data/llms.txt\`](./data/llms.txt)`,
      "",
      "## Contents",
      "",
      ...sections.map(
        (sec) => `- [${sec.label}](#${slugifyHeading(sec.label)}) (${sec.items.length})`
      ),
      ...(v3Repos.length > 0
        ? [`- [Effect v3 (Active Legacy)](#effect-v3-active-legacy) (${v3Repos.length})`]
        : []),
      "",
    ];

    for (const sec of sections) {
      readmeLines.push(
        `## ${sec.label}`,
        "",
        ...sec.items.map((r) => formatRepoLine(r, options.topics[r.repoKey])),
        ""
      );
    }

    if (v3Repos.length > 0) {
      readmeLines.push(
        "## Effect v3 (Active Legacy)",
        "",
        "<details>",
        `<summary>Show ${v3Repos.length} active Effect v3 repositories</summary>`,
        "",
        ...v3Repos.map((r) => formatRepoLine(r, options.topics[r.repoKey])),
        "",
        "</details>",
        ""
      );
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
    );

    yield* fs.writeFileString(options.readmePath, readmeLines.join("\n"));

    // Compact llms.txt export for coding agents
    const llmsLines: string[] = [
      `# Effect Universe — Automated Effect Ecosystem Index (effect@${options.doc.effectContext.latestV4})`,
      `# Generated: ${options.doc.generatedAt.slice(0, 10)} | Active curated repositories: ${curated.length}`,
      "# Format: repo | packages | target | summary | docs",
      "",
    ];

    for (const sec of sections) {
      llmsLines.push(`## ${sec.label}`);
      for (const r of sec.items) {
        const summary = cleanText(
          options.topics[r.repoKey]?.summary || r.githubDescription || r.flagship.description || ""
        ).slice(0, 120);
        const pkgs = r.packages.map((p) => p.name).slice(0, 4).join(", ");
        llmsLines.push(
          `- ${r.repoFull} | ${pkgs} | ${r.target} | ${summary}${r.docsUrl ? ` | ${r.docsUrl}` : ""}`
        );
      }
      llmsLines.push("");
    }

    if (v3Repos.length > 0) {
      llmsLines.push("## Effect v3 (Active Legacy)");
      for (const r of v3Repos) {
        const summary = cleanText(
          options.topics[r.repoKey]?.summary || r.githubDescription || r.flagship.description || ""
        ).slice(0, 120);
        const pkgs = r.packages.map((p) => p.name).slice(0, 4).join(", ");
        llmsLines.push(
          `- ${r.repoFull} | ${pkgs} | v3 | ${summary}${r.docsUrl ? ` | ${r.docsUrl}` : ""}`
        );
      }
      llmsLines.push("");
    }

    yield* fs.writeFileString(options.llmsPath, llmsLines.join("\n"));
    yield* Console.log(
      `[render] Wrote ${options.readmePath} (${v4AndTooling.length} v4/tooling across ${sections.length} topics + ${v3Repos.length} v3) and ${options.llmsPath}`
    );
  });
