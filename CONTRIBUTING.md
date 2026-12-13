# Contributing

The discovery, scoring, and classification rules behind Effect Universe are admittedly subjective — issues and PRs proposing tweaks to the algorithm are welcome. See [METHODOLOGY.md](./METHODOLOGY.md) for how it currently works.

## Getting a Library Indexed

You don't need to open a PR to add a library — the weekly run discovers packages automatically. To be eligible, publish to npm with:

- A GitHub `repository` URL in `package.json`
- `effect` (or `@effect/*`) in `peerDependencies` or `dependencies` (not required for standalone Effect tooling like linters, plugins, analyzers, or codegen)
- `"effect-ts"` or `"effect"` in `package.json` `keywords` (recommended for reliable discovery)

## Running Locally

You can use the [Nix flake](./flake.nix) or install `bun` directly:

```bash
nix develop               # optional: provides bun, gh, and git
bun install
bun run render            # re-render README.md from cached data
bun run update            # refresh npm + GitHub data, classify changes, render README.md
bun run classify -- --all # re-run effect/ai topic classification across all curated repos
bun run guard             # run the churn & poisoning check against HEAD:README.md
```

### Verification

Before opening a PR, run:

```bash
bun test
bun run typecheck
bun run lint
```
