# Methodology

Effect Universe is rebuilt every week by an automated pipeline. It discovers Effect packages on npm, filters for active Effect v4 libraries and tooling, scores each repository, and writes the qualifying entries to `README.md`.

This page explains how it works in plain terms. For the exact formulas and edge cases, read the code in [`src/`](./src).

## 1. Discovery

Each weekly run gathers candidate packages from three sources:

- **npm search:** packages tagged with `effect` or `effect-ts`, plus a text search for `effect` (with polite pacing and retry backoff).
- **Dependents:** top packages depending on `effect` or `@effect/platform`, sorted by downloads via [ecosyste.ms](https://ecosyste.ms).
- **The previous index:** packages seen in earlier runs, so search pagination jitter doesn't drop a library from one week to the next. Every carried-forward package is re-evaluated from scratch.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for what to include in `package.json` to get picked up automatically.

## 2. What Gets Listed

A repository has to pass four checks:

- **Built for Effect developers:** Official `effect` and `@effect/*` core packages are excluded, as are end-user apps or CLIs that only use Effect internally. The package must also link to a public GitHub repository.
- **Effect v4 compatible (or Effect tooling):** Libraries must support Effect v4 GA (either v4-only or dual v3+v4) based on their declared `effect` range and a publish date on or after Effect v4 GA. Packages targeting only v3, v2, or a pre-GA v4 beta/RC are excluded. If a package's `latest` tag hasn't moved to v4 yet, newer active release-channel dist-tags (`v4`, `rc`, `beta`, `next`, `alpha`) targeting v4 GA are evaluated. Standalone Effect tooling (such as linters or code generators) doesn't need an `effect` version range.
- **Actively maintained:** Each package is assigned a health status based on its npm publish history and GitHub push activity, and only `active` packages qualify:

| Status       | Meaning                                                               |
| ------------ | --------------------------------------------------------------------- |
| `active`     | Published to npm or pushed to GitHub within the last 6 months         |
| `stale`      | No activity for 6–12 months, or still pinned to an Effect v4 beta     |
| `abandoned`  | Over a year of inactivity, archived on GitHub, or targeting Effect v2 |
| `deprecated` | Marked deprecated on npm                                              |

- **Clears the quality cutoff:** Described below.

## 3. Scoring

Packages published from the same GitHub repository are rolled up into a single entry. For monorepos, the index picks the repository's representative package by preferring active packages first, then Effect v4 compatibility, then the highest score.

Each package's score combines three areas:

- **Adoption:** External community pull — GitHub stars, weekly npm downloads, forks, pull requests and issues from outside contributors, and other indexed packages that depend on it. Bots, repo maintainers, and cross-dependencies between packages sharing a maintainer or org don't count as external adoption; downloads carry less weight when `effect` is an optional peer dependency or when the GitHub repository has zero stars.
- **Commitment:** Ongoing maintenance — how long the project has been actively worked on, recent release and commit cadence, whether it migrated from Effect v3 to v4 (or has sustained multi-month v4 maintenance), and staying current with the latest Effect v4 release. A library can score well here through either a long track record or a steady recent pace.
- **Polish:** Packaging craft — declaring `effect` as a peer dependency, linking a dedicated documentation site, and publishing with npm provenance.

Signals use logarithmic scaling and caps so there are diminishing returns: going from 10 to 100 stars matters as much as going from 100 to 1,000, and no single signal is enough to clear the cutoff on its own. Every repository is scored strictly on its own package and repo signals — author reputation isn't factored in.

## 4. Topics, Summaries & Agent Catalog

After selection, each listed repository is assigned a topic from a fixed taxonomy, a one-sentence summary for `README.md`, and a 2–3 sentence technical `details` overview grounded in its GitHub `README.md` using `effect/ai`.

Results are cached in [`data/topics.json`](./data/topics.json) keyed by a content hash of repository metadata, so weekly runs only re-classify new or changed repositories (with a keyword fallback if no AI provider is configured). Listed repositories are grouped by topic and sorted A–Z in `README.md`, and the same curated list (including `details`, package versions, and Effect version ranges) is written to [`data/catalog.json`](./data/catalog.json) for agents and tools.

## 5. Weekly Updates

A GitHub Actions workflow runs every Monday to refresh the index and regenerate `README.md`. Before publishing, automated checks look for unusual churn or suspicious changes in the diff. Clean updates are committed and pushed straight to `main`; anything flagged — or if automated review can't run — opens a pull request for human review instead.
