# Contributing

The discovery, scoring, and classification rules behind Effect Universe are admittedly subjective — issues and PRs proposing tweaks to the algorithm are welcome. See [METHODOLOGY.md](./METHODOLOGY.md) for how it currently works.

## Getting a Library Indexed

You don't need to open a PR to add a library. To be picked up automatically on the weekly run, publish to npm with:

- `effect` in `peerDependencies`
- a GitHub `repository` URL in `package.json`
- `"effect-ts"` in `package.json` `keywords`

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
