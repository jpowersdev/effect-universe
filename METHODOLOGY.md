# Methodology

**Effect Universe** is automatically updated on a weekly schedule to provide a zero-rot index of active TypeScript/npm Effect libraries without turning the directory into a competitive leaderboard. (For a hand-curated list of talks, articles, apps, and non-TypeScript Effect projects, see [Marve10s/awesome-effect](https://github.com/Marve10s/awesome-effect).)

## 1. Automated Discovery

Every run builds its candidate pool automatically — zero manual allowlists and no submission PRs required:

- npm registry keyword & search queries (`keywords:effect-ts`, `keywords:effect`, `effect-ts`, `effect`)
- `ecosyste.ms` dependents of `effect` and `@effect/platform`
- Previously indexed packages from `data/index.json` (carried into the evaluation pool so packages never vanish on search pagination jitter — they are still freshly evaluated and retired if stale or below cutoff)

Official `@effect/*` core packages are excluded. End-user CLI/apps that merely use `effect` internally (without exposing an Effect library API or tooling) are filtered out.

> **To make sure your library is discovered automatically:** publish to npm with `effect` in `peerDependencies`, a GitHub `repository` URL, and `"effect-ts"` in `package.json` `keywords`.

## 2. Deterministic Compatibility & Health Checks

Using the live `effect` npm release timeline (`v4` GA, `v4-beta`, `v3`, `v2`), each package is classified deterministically:

- **Effect version target:** `v4`, `v3+v4`, `v3`, `v4-beta`, `v2`, or `unknown` (via `semver.intersects` bounded with `<4.0.0-0` / `<3.0.0-0` and release-date guards).
- **Health status:**
  - `deprecated` — npm `deprecated` flag set
  - `abandoned` — GitHub repository archived, targets EOL Effect v2, stuck on `v4-beta` >180d, or >365d since last publish/push
  - `stale` — stuck on `v4-beta` or 180–365d since last publish/push
  - `active` — published or pushed within the last 180 days

## 3. Repository Roll-up & Inclusion Cutoff

Monorepos publishing multiple packages roll up into **one repository entry**, evaluated using the repository's best package score (`max(packageScore)`). Only **pure per-package signals** are used (no author allowlists or popularity priors):

1. **Adoption (external pull):**
   - GitHub stars (`log10(stars + 1) × 1.4`)
   - Weekly npm downloads (`log10(downloads + 1) × 0.75`, reduced to `0.15` for optional peers)
   - Community forks ≥ 2 (`min(0.80, log10(forks + 1) × 0.50)`)
   - External human PR & issue contributors (`min(0.75, log10(extPr × 1.5 + extIssues + 1) × 0.65)`, excluding bots via `author.__typename === "User"` and maintainers via `authorAssociation`)
   - Intra-ecosystem dependents (`min(1.00, log10(otherAuthors + 1) × 0.85)`, deduplicated by dependent `authorKey` and excluding packages sharing a GitHub owner, npm scope, npm maintainer, or primary commit author)
2. **Commitment (`(max(Maturity, Cadence) + 0.20 × min) × healthMultiplier`):**
   - **Maturity (`0..2.50`):** Active maintenance span (`max(lastPublish - created, lastPush - repoCreated)`, not raw untouched age) + Effect v3→v4 migration survival (`+0.70`) or multi-month v4 maintenance (`+0.35`).
   - **Cadence (`0..2.50`):** Distinct npm release weeks (90d) + active release months (180d) from `doc.time`, 90d commit velocity (multi-week gated), and staying current with latest `effect@4.x` (`+0.25`).
3. **Polish (author-controlled craft):**
   - Clean `peerDependencies.effect` (`+0.30`)
   - Dedicated non-GitHub, non-social docs/homepage (`+0.60`)
   - npm SLSA provenance attestation (`+0.40`)

A repository is included in `README.md` when **`health === "active"`, it is not Effect v3-only (`target !== "v3"`), and `score >= 6.0`**. Included repositories are grouped by topic and sorted **A–Z** — scores are used solely to filter out the unmaintained/experimental long tail, not to publicly rank projects.

## 4. Topic Classification (`effect/ai`)

Only repositories that pass the inclusion cutoff are classified into topics using `effect/ai` (`LanguageModel.generateObject` with a strict `effect/Schema` taxonomy). Classifications are cached in [`data/topics.json`](./data/topics.json) keyed by a SHA-256 hash of each repo's description and package metadata, so weekly runs only call the model for newly eligible or changed repositories.

Supported providers (auto-detected from environment variables, or overridden with `AI_PROVIDER` / `AI_MODEL`):

- `ANTHROPIC_API_KEY` (`@effect/ai-anthropic`, default `claude-haiku-4-5-20251001`)
- `OPENAI_API_KEY` (`@effect/ai-openai`, default `gpt-4o-mini`)
- `OPENROUTER_API_KEY` (`@effect/ai-openrouter`, default `google/gemini-2.5-flash-lite`)

If no API key is configured, a deterministic keyword fallback is used.
