# Effect Universe

> Automated, live-updated index of active TypeScript/npm community repositories in the [Effect](https://effect.website) ecosystem (evaluated against `effect@4.2.1`).
>
> An open, deterministic health & quality check decides inclusion (active maintenance + `score >= 6.0`, monorepos rolled up into a single repository entry). Included repositories are grouped by topic and sorted **A–Z** — no public rankings or scores. See [METHODOLOGY.md](./METHODOLOGY.md) for details.
>
> **Looking for a hand-curated list** covering talks, articles, learning resources, apps, and Effect implementations in other languages? Check out [**Marve10s/awesome-effect**](https://github.com/Marve10s/awesome-effect).
>
> **Missing an npm library?** Open a 1-line PR adding its package name to [`seeds.json`](./seeds.json) so the indexer evaluates it (seeded packages still go through the same Effect compatibility, staleness, and inclusion checks). You can also add a `topicOverrides` entry there if a repository belongs in a different section.

- **Active Effect v4 / tooling repositories:** 106
- **Active Effect v3 legacy repositories:** 6
- **Last updated:** 2026-12-13 · **Agent export:** [`data/llms.txt`](./data/llms.txt)

## Contents

- [AI, Agents & MCP](#ai-agents--mcp) (11)
- [Authentication](#authentication) (2)
- [CLI & Terminal](#cli--terminal) (3)
- [Cloud & Infrastructure](#cloud--infrastructure) (4)
- [Databases & Storage](#databases--storage) (14)
- [Dev Tooling](#dev-tooling) (7)
- [Framework Integrations](#framework-integrations) (6)
- [HTTP, RPC & APIs](#http-rpc--apis) (9)
- [Messaging & Workflows](#messaging--workflows) (6)
- [Observability](#observability) (5)
- [OpenAPI & Codegen](#openapi--codegen) (4)
- [Schema & Utilities](#schema--utilities) (6)
- [SDKs & API Clients](#sdks--api-clients) (7)
- [State & UI](#state--ui) (14)
- [Testing & Browser Automation](#testing--browser-automation) (6)
- [Web3 & Blockchain](#web3--blockchain) (2)
- [Effect v3 (Active Legacy)](#effect-v3-active-legacy) (6)

## AI, Agents & MCP

- [**advait/effect-durable-agent**](https://github.com/advait/effect-durable-agent) — Redux-inspired durable AI agent framework on Effect and Cloudflare Durable Objects. (`effect-durable-agent`, `effect-durable-agent-cloudflare`, `effect-durable-agent-celld`)
- [**anomalyco/opencode**](https://github.com/anomalyco/opencode) — Effect client SDK for the OpenCode open-source coding agent. (`@opencode/client` · [docs](https://opencode.ai))
- [**betalyra/effect-uai**](https://github.com/betalyra/effect-uai) — Modular Effect building blocks and provider adapters for agentic AI. (`@effect-uai/core`, `@effect-uai/anthropic` +9 more · [docs](https://effect-uai.com))
- [**codeworksh/codework**](https://github.com/codeworksh/codework) — Coding-agent toolkit with unified LLM APIs, schemas, and tool harnesses on Effect. (`@codeworksh/schema` · [docs](https://www.codework.sh))
- [**humanlayer/fold**](https://github.com/humanlayer/fold) — Provider-agnostic, isomorphic Effect AI agent core and provider layers. (`@humanlayer/effect-ai-anthropic`, `@humanlayer/effect-ai-openai`, `@humanlayer/effect-ai-openai-compat`)
- [**LionSR/TeXRA**](https://github.com/LionSR/TeXRA) — AI research assistant and worldline primitives built with Effect. (`@texra-ai/worldline` · [docs](https://texra.ai))
- [**magoz/yolk-sdk**](https://github.com/magoz/yolk-sdk) — Effect-native TypeScript agent stack covering agent loops, MCP, knowledge, and connectors. (`@yolk-sdk/mcp`, `@yolk-sdk/vercel-workflows`, `@yolk-sdk/pool` · [docs](https://yolk-docs.vercel.app/))
- [**smithersai/vibelang**](https://github.com/smithersai/vibelang) — Runtime for authoring domain specs that compile and execute on Effect. (`vibelang-runtime` · [docs](https://vibelang.sh))
- [**spencerbeggs/okfit**](https://github.com/spencerbeggs/okfit) — Node.js tooling for Open Knowledge Format agentic documentation built with Effect. (`@okfit/core`)
- [**TanStack/ai**](https://github.com/TanStack/ai) — Effect integration for TanStack AI provider-agnostic streaming chat, tools, and agents. (`@tanstack/ai-effect` · [docs](https://tanstack.com/ai/latest))
- [**yielded-dev/agent**](https://github.com/yielded-dev/agent) — Agent harness toolkit and SQL storage primitives built on Effect AI. (`@yielded/agent-storage-sql`, `@effect-agent/ai-typesafe` · [docs](https://yielded.dev/agent/))

## Authentication

- [**alex-golubev/better-auth-effect-adapter**](https://github.com/alex-golubev/better-auth-effect-adapter) — Better Auth database adapter backed by Effect SQL (PostgreSQL, MySQL, SQLite). (`better-auth-effect`)
- [**thomasfosterau/effect-auth**](https://github.com/thomasfosterau/effect-auth) — Authentication and authorization primitives (Argon2, Postgres, Cloudflare) for Effect. (`@thomasfosterau/effect-auth-argon2`, `@thomasfosterau/effect-auth-alchemy-postgres`, `@thomasfosterau/effect-auth-alchemy-cloudflare` · [docs](https://thomasfosterau.github.io/effect-auth/))

## CLI & Terminal

- [**chenxin-yan/crust**](https://github.com/chenxin-yan/crust) — Composable TypeScript CLI framework integration for Effect. (`@crustjs/effect` · [docs](https://crustjs.com))
- [**jdx/usage**](https://github.com/jdx/usage) — Effect integration for the Usage CLI specification format. (`usage-spec-effect` · [docs](https://usage.jdx.dev/spec/integrations/effect))
- [**lloydrichards/effect-boxes**](https://github.com/lloydrichards/effect-boxes) — Functional TUI box layout system and Storybook built with Effect. (`effect-boxes`, `@effect-boxes/storybook` · [docs](https://effect-boxes.lloydrichards.dev))

## Cloud & Infrastructure

- [**alchemy-run/alchemy**](https://github.com/alchemy-run/alchemy) — Infrastructure as Effects — declarative cloud resources and deployments built on Effect. (`alchemy`, `@alchemy.run/test` +7 more · [docs](https://alchemy.run))
- [**danieljvdm/effect-cf**](https://github.com/danieljvdm/effect-cf) — Effect-native primitives for Cloudflare Workers and platform bindings. (`effect-cf`)
- [**samebase/samebase**](https://github.com/samebase/samebase) — Alchemy deployment dashboard and Convex infrastructure bindings for Effect. (`@samebase/alchemy-convex` · [docs](https://samebase.com))
- [**successkrisz/effect-packages**](https://github.com/successkrisz/effect-packages) — AWS Lambda runtime, OAuth client, and RFC 9457 Problem JSON libraries for Effect. (`effect-lambda`, `@ballatech/effect-oauth-client` +3 more)

## Databases & Storage

- [**bjacobso/triplex**](https://github.com/bjacobso/triplex) — Effect-native fact database for explainable application state. (`@triplex-build/triplex` · [docs](https://triplex.build))
- [**doubleloop-io/effect-mongodb**](https://github.com/doubleloop-io/effect-mongodb) — MongoDB client services and typed toolkit for Effect. (`effect-mongodb`, `@effect-mongodb/services` · [docs](https://doubleloop-io.github.io/effect-mongodb/))
- [**dxos/dxos**](https://github.com/dxos/dxos) — Effect integration for DXOS local-first peer-to-peer protocols and data tooling. (`@dxos/effect` · [docs](https://dxos.org))
- [**evryg-org/effect-contrib**](https://github.com/evryg-org/effect-contrib) — Neo4j graph schema compiler, resolvers, Vitest helpers, and Testcontainers for Effect. (`@evryg/effect-neo4j-schema`, `@evryg/effect-vitest-neo4j`, `@evryg/effect-testcontainers` · [docs](https://www.evryg.com))
- [**ismailkarsli/TypeSQL**](https://github.com/ismailkarsli/TypeSQL) — Type-safe raw SQL with instant TypeScript inference and Effect integration. (`@typesql/effect` · [docs](https://typesql.karsli.net/adapters/effect))
- [**jmenga/effect-dynamodb**](https://github.com/jmenga/effect-dynamodb) — Schema-first DynamoDB ORM with geospatial support for Effect. (`effect-dynamodb`, `@effect-dynamodb/schema` +2 more · [docs](https://jmenga.github.io/effect-dynamodb))
- [**lloydrichards/effect-virtual-fs**](https://github.com/lloydrichards/effect-virtual-fs) — Runtime-neutral virtual and in-memory FileSystem implementations for Effect. (`@effect-vfs/core`, `@effect-vfs/node` · [docs](https://effect-vfs.lloydrichards.dev))
- [**m9tdev/effect-prisma-generator**](https://github.com/m9tdev/effect-prisma-generator) — Prisma generator emitting typed, Effect-native service wrappers with error and transaction handling. (`effect-prisma-generator`)
- [**MapleTechLabs/effect-orm**](https://github.com/MapleTechLabs/effect-orm) — Type-safe ClickHouse and PostgreSQL ORM queries for Effect. (`@maple-dev/effect-orm` · [docs](https://effect-orm.maple.dev))
- [**neondatabase/neon-pkgs**](https://github.com/neondatabase/neon-pkgs) — Official Effect SDK and bindings for Neon serverless Postgres. (`@neon/effect` · [docs](https://neon.com))
- [**pkishorez/monorepo**](https://github.com/pkishorez/monorepo) — Database-agnostic single-table design and sync toolkit built on Effect. (`@kestack/std-toolkit`)
- [**relsunkaev/effect-qb**](https://github.com/relsunkaev/effect-qb) — Schema-driven, typed SQL query builder for PostgreSQL, MySQL, and SQLite with Effect. (`effect-qb`, `effect-db`)
- [**rjdellecese/confect**](https://github.com/rjdellecese/confect) — Full-stack Effect integration for Convex databases, React, and Foldkit. (`@confect/react`, `@confect/foldkit` · [docs](https://confect.dev))
- [**samuelho-dev/prisma-effect-kysely**](https://github.com/samuelho-dev/prisma-effect-kysely) — Generate Kysely-compatible Effect schemas directly from Prisma models. (`prisma-effect-kysely`)

## Dev Tooling

- [**cevr/effect-oxlint**](https://github.com/cevr/effect-oxlint) — oxlint plugin enforcing Effect-specific lint rules and best practices. (`oxlint-plugin-effect`)
- [**doubleloop-io/oxlint-plugin-effect**](https://github.com/doubleloop-io/oxlint-plugin-effect) — oxlint rule set enforcing Effect coding conventions and safety checks. (`@doubleloop-io/oxlint-plugin-effect` · [docs](https://doubleloop-io.github.io/oxlint-plugin-effect/))
- [**ericclemmons/effect-ci**](https://github.com/ericclemmons/effect-ci) — Author portable CI pipelines and workflows using Effect. (`effect-ci` · [docs](https://effect-ci-docs.ericclemmons.workers.dev/))
- [**jagreehal/effect-analyzer**](https://github.com/jagreehal/effect-analyzer) — Static analysis tooling for inspecting Effect code structure and complexity. (`effect-analyzer` · [docs](https://jagreehal.github.io/effect-analyzer/))
- [**lloydrichards/stack-effect**](https://github.com/lloydrichards/stack-effect) — CLI scaffolder for Effect applications using composable community modules. (`@stack-effect/author`, `stack-effect` · [docs](https://stack-effect.lloydrichards.dev))
- [**mpsuesser/effect-oxlint**](https://github.com/mpsuesser/effect-oxlint) — Author custom oxlint rules using Effect v4. (`effect-oxlint`)
- [**nikelborm/effect-garden**](https://github.com/nikelborm/effect-garden) — oxlint plugin enforcing clean Effect import conventions. (`oxlint-plugin-effect-imports` · [docs](https://effect.website))

## Framework Integrations

- [**artisanstreet/svelte-effect-runtime**](https://github.com/artisanstreet/svelte-effect-runtime) — Effect managed runtime integration for Svelte applications. (`svelte-effect-runtime` · [docs](https://barekey.dev/docs/ser))
- [**craft-ts/craft-ts**](https://github.com/craft-ts/craft-ts) — Angular state management library with Effect and Stream integrations. (`@craft-ts/effect`, `@craft-ts/stream-effect` · [docs](https://craft-ts.github.io/craft/))
- [**get-brickkit/brick**](https://github.com/get-brickkit/brick) — Full-stack backend framework on Bun and Effect with validated actions, CRUD, and events. (`@brickkit/core` · [docs](https://brickkit.dev))
- [**nounder/effect-start**](https://github.com/nounder/effect-start) — Declarative full-stack web application framework built on Effect. (`effect-start`)
- [**PatrickOgilvie/popcomputer-web**](https://github.com/PatrickOgilvie/popcomputer-web) — Batteries-included full-stack Effect framework for Cloudflare Workers. (`@popcomputer/web` · [docs](https://web.popcomputer.com))
- [**thomasfosterau/effect-svelte**](https://github.com/thomasfosterau/effect-svelte) — Svelte and SvelteKit integration bindings for Effect. (`@thomasfosterau/effect-svelte`, `@thomasfosterau/effect-sveltekit`)

## HTTP, RPC & APIs

- [**gjermundgaraba/effect-actions**](https://github.com/gjermundgaraba/effect-actions) — Define Effect actions once and expose them over HTTP, MCP, AI toolkits, and CLIs. (`@gjermundgaraba/effect-actions`, `@gjermundgaraba/effect-actions-better-auth`)
- [**jambudipa/spider**](https://github.com/jambudipa/spider) — Resumable web scraping framework with middleware support built on Effect. (`@jambudipa/spider`)
- [**middleapi/orpc**](https://github.com/middleapi/orpc) — Official Effect integration for oRPC end-to-end typesafe APIs. (`@orpc/effect` · [docs](https://orpc.dev))
- [**monarcode/effetch**](https://github.com/monarcode/effetch) — Schema-driven HTTP client helpers built on Effect v4 HttpClient. (`@monarcode/effetch` · [docs](https://effetch.monarcode.dev))
- [**monarcode/effetch-query**](https://github.com/monarcode/effetch-query) — Effect v4 queries and mutations inspired by TanStack Query with caching and invalidation. (`@monarcode/effetch-query` · [docs](https://effetch-query.monarcode.dev))
- [**ShivaeDev/platform**](https://github.com/ShivaeDev/platform) — Shared Effect HTTP, testing, and reconciler packages. (`@shivaedev/http`, `@shivaedev/test`, `@shivaedev/reconciler`)
- [**thomasfosterau/effect-jsonapi**](https://github.com/thomasfosterau/effect-jsonapi) — Build specification-compliant JSON:API servers and responses in Effect. (`@thomasfosterau/effect-jsonapi`)
- [**ueberBrot/effect-api-query**](https://github.com/ueberBrot/effect-api-query) — Type-safe TanStack Query hooks derived from Effect RPC and HTTP API contracts. (`@ueberbrot/effect-api-query` · [docs](https://ueberbrot.github.io/effect-api-query/))
- [**utopyin/effect-orpc**](https://github.com/utopyin/effect-orpc) — Effect integration utilities for oRPC procedures and clients. (`effect-orpc`)

## Messaging & Workflows

- [**cevr/effect-encore**](https://github.com/cevr/effect-encore) — Declarative actors and durable workflows built for @effect/cluster. (`effect-encore`)
- [**CodeForBreakfast/eventsourcing**](https://github.com/CodeForBreakfast/eventsourcing) — Event sourcing stores (incl. Postgres) and ESLint rules built on Effect. (`@codeforbreakfast/eslint-effect`, `@codeforbreakfast/eventsourcing-store` +17 more)
- [**erikshestopal/effect-inngest**](https://github.com/erikshestopal/effect-inngest) — Build durable, type-safe background workflows with Effect and Inngest. (`effect-inngest`)
- [**rivet-dev/rivet**](https://github.com/rivet-dev/rivet) — Effect bindings for Rivet, a high-density orchestrator for stateful and agentic workloads. (`@rivetkit/effect` · [docs](https://www.rivet.dev))
- [**smithersai/smithers**](https://github.com/smithersai/smithers) — Durable TypeScript workflows with incremental build-style caching for coding agents. (`@smthrs/flows`, `@smthrs/crypto` +13 more · [docs](https://smithers.sh))
- [**TeamWarp/effect-mq**](https://github.com/TeamWarp/effect-mq) — Effect-native background jobs with schema-first queues, workers, Redis, and Postgres stores. (`effect-mq` · [docs](https://www.effect-mq.com))

## Observability

- [**cevr/effect-wide-event**](https://github.com/cevr/effect-wide-event) — Structured wide-event logging per request for Effect applications. (`effect-wide-event`)
- [**getsentry/sentry-javascript**](https://github.com/getsentry/sentry-javascript) — Official Sentry error tracking and tracing integration for Effect. (`@sentry/effect` · [docs](https://sentry.io))
- [**jagreehal/autotel**](https://github.com/jagreehal/autotel) — Zero-boilerplate OpenTelemetry instrumentation integration for Effect. (`autotel-effect` · [docs](https://jagreehal.github.io/autotel/))
- [**MapleTechLabs/maple**](https://github.com/MapleTechLabs/maple) — Effect SDK for the Maple OpenTelemetry observability platform. (`@maple-dev/effect-sdk` · [docs](https://maple.dev/docs/sdks/effect))
- [**third774/cloudflare-effect-tracer**](https://github.com/third774/cloudflare-effect-tracer) — Export Effect OpenTelemetry traces to Cloudflare Workers Observability dashboards. (`cloudflare-effect-tracer`)

## OpenAPI & Codegen

- [**Hebilicious/acidcat**](https://github.com/Hebilicious/acidcat) — Language-neutral application capability catalog and Effect runtime bindings. (`@acid-cat/core-effect` · [docs](https://acidcat.hebilicious.workers.dev/))
- [**orval-labs/orval**](https://github.com/orval-labs/orval) — Generate type-safe Effect HTTP clients from OpenAPI v3 and Swagger v2 specifications. (`@orval/effect` · [docs](https://orval.dev/docs/guides/effect))
- [**tim-smart/openapi-gen**](https://github.com/tim-smart/openapi-gen) — Generate typed Effect HTTP clients from OpenAPI specifications. (`@tim-smart/openapi-gen`)
- [**use-drzl/drzl**](https://github.com/use-drzl/drzl) — Code generator turning Drizzle ORM schemas into Effect services and HTTP handlers. (`@drzl/generator-effect-http`, `@drzl/generator-effect` · [docs](https://use-drzl.github.io/drzl/))

## Schema & Utilities

- [**complexdatacollective/network-canvas-monorepo**](https://github.com/complexdatacollective/network-canvas-monorepo) — Effect data pipeline for exporting Network Canvas interview graphs to CSV and GraphML. (`@codaco/network-exporters`)
- [**dmno-dev/varlock**](https://github.com/dmno-dev/varlock) — Effect plugin for Varlock schema-validated, AI-safe .env secret management. (`@varlock/effect-plugin` · [docs](https://varlock.dev/plugins/effect/))
- [**fiws/effect-libreoffice**](https://github.com/fiws/effect-libreoffice) — Document format conversion wrapper around LibreOffice for Effect. (`effect-libreoffice` · [docs](https://fiws.github.io/effect-libreoffice/))
- [**parischap/effect-libs**](https://github.com/parischap/effect-libs) — Effect utilities for pretty-printing, ANSI styling, date/number parsing, and conversions. (`@parischap/pretty-print`, `@parischap/ansi-styles`, `@parischap/conversions`)
- [**rjdellecese/effect-units**](https://github.com/rjdellecese/effect-units) — Type-safe physical quantities and unit conversions for Effect. (`effect-units`)
- [**spencerbeggs/effected**](https://github.com/spencerbeggs/effected) — Practical Effect utilities for globs, config files, and runtime plumbing. (`@effected/glob`, `@effected/config-file` +8 more)

## SDKs & API Clients

- [**fwal/effect-firebase**](https://github.com/fwal/effect-firebase) — Firebase client and Admin SDK adapters for Effect. (`effect-firebase`, `@effect-firebase/admin`)
- [**NeonTechSpace/Fluxerly.js**](https://github.com/NeonTechSpace/Fluxerly.js) — Effect-based TypeScript SDK for building Fluxer bots. (`@neontechspace/fluxerly` · [docs](https://fluxerly.neontechspace.com/))
- [**putdotio/putio-sdk-typescript**](https://github.com/putdotio/putio-sdk-typescript) — Official TypeScript SDK for the put.io API built with Effect. (`@putdotio/sdk` · [docs](https://devs.put.io))
- [**supabase/cli**](https://github.com/supabase/cli) — Supabase project configuration and CLI utilities using Effect. (`@supabase/config` · [docs](https://supabase.com/docs/reference/cli/about))
- [**tim-smart/dfx**](https://github.com/tim-smart/dfx) — Type-safe Discord API and gateway library built on Effect. (`dfx`)
- [**timmo001/system-bridge**](https://github.com/timmo001/system-bridge) — Effect client library for interacting with System Bridge host telemetry and controls. (`@timmo001/effect-system-bridge` · [docs](https://system-bridge.timmo.dev))
- [**tobimori/effect-attio**](https://github.com/tobimori/effect-attio) — Schema-driven, strongly typed Effect SDK for the Attio CRM REST API. (`effect-attio`)

## State & UI

- [**cevr/effect-machine**](https://github.com/cevr/effect-machine) — Schema-first finite state machines for Effect. (`effect-machine`)
- [**doeixd/foldkit-plus**](https://github.com/doeixd/foldkit-plus) — Extensions for Foldkit apps: remote data, local-first sync, WebMCP, and CMS helpers. (`foldkit-agent-webmcp`, `foldkit-remote-server` +10 more · [docs](https://foldkit-plus.pages.dev/agent/guides/agent-webmcp))
- [**foldkit/foldkit**](https://github.com/foldkit/foldkit) — Elm-inspired TypeScript frontend framework built natively on Effect. (`foldkit` · [docs](https://foldkit.dev))
- [**humanlayer/effect-machine**](https://github.com/humanlayer/effect-machine) — Schema-first finite state machines for Effect. (`@humanlayer/effect-machine`)
- [**ilhajs/ilha**](https://github.com/ilhajs/ilha) — Lightweight islands web UI library and SDK powered by Effect. (`ilha`, `@ilha/ui-sdk` · [docs](https://ilha.build/))
- [**jarrednorrisdev/effect-atom-svelte**](https://github.com/jarrednorrisdev/effect-atom-svelte) — Svelte 5 reactive bindings for Effect Atom with async SSR and hydration. (`effect-atom-svelte` · [docs](https://atom.jarrednorris.dev))
- [**lucas-barake/effect-form**](https://github.com/lucas-barake/effect-form) — Type-safe forms built with Effect Schema and React. (`@lucas-barake/effect-form`, `@lucas-barake/effect-form-react`)
- [**octanejs/octane**](https://github.com/octanejs/octane) — Effect Atom reactive state bindings for the Octane compiled UI framework. (`@octanejs/effect-atom` · [docs](https://octanejs.dev))
- [**react-hook-form/resolvers**](https://github.com/react-hook-form/resolvers) — Official Effect Schema validation resolver for React Hook Form. (`@hookform/resolvers` · [docs](https://react-hook-form.com))
- [**savkelita/tea-effect**](https://github.com/savkelita/tea-effect) — The Elm Architecture (TEA) implementation for TypeScript powered by Effect. (`tea-effect` · [docs](https://savkelita.github.io/tea-effect/))
- [**statelyai/xstate**](https://github.com/statelyai/xstate) — Official Effect integration for XState state machines, statecharts, and actors. (`@xstate/effect` · [docs](https://stately.ai/docs))
- [**tanvesh01/effect-swiftui**](https://github.com/tanvesh01/effect-swiftui) — Render Effect UI components natively in macOS and iOS SwiftUI apps. (`effect-swiftui` · [docs](https://tanvesh01.github.io/effect-swiftui/))
- [**typeonce-dev/effect-machine**](https://github.com/typeonce-dev/effect-machine) — Schema-first state machines, statecharts, React bindings, and devtools for Effect. (`@typeonce/effect-machine`, `@typeonce/effect-machine-react` +2 more · [docs](https://effect-machine.typeonce.dev))
- [**wardiclabs/wardic**](https://github.com/wardiclabs/wardic) — DOM animation engine with a Motion-compatible API built on Effect. (`@wardic/dom` · [docs](https://wardic.dev))

## Testing & Browser Automation

- [**cevr/effect-bun-test**](https://github.com/cevr/effect-bun-test) — Effect testing utilities and scoped helpers for bun:test. (`effect-bun-test`)
- [**Jobflow-io/effect-playwright**](https://github.com/Jobflow-io/effect-playwright) — Playwright browser automation wrapper for Effect. (`effect-playwright` · [docs](https://jobflow-io.github.io/effect-playwright/))
- [**leonitousconforti/efffrida**](https://github.com/leonitousconforti/efffrida) — Effect compatibility layers (Vitest pool, SQL, RPC) for Frida instrumentation. (`@efffrida/vitest-pool`, `@efffrida/sql` +6 more)
- [**systemfsoftware/systemfsoftware**](https://github.com/systemfsoftware/systemfsoftware) — Gherkin BDD testing and simulation kernel composing Given/When/Then steps as Effects. (`@systemfsoftware/effect-gherkin-spec`, `@systemfsoftware/effect-cell-types` +27 more)
- [**tatemz/effect-bdd**](https://github.com/tatemz/effect-bdd) — Effect-native BDD test runner for Gherkin feature files. (`effect-bdd`)
- [**usestrider/strider**](https://github.com/usestrider/strider) — Browser automation for Effect driving Chromium, Firefox, and WebKit for scripts, tests, and agents. (`@usestrider/browser`, `@usestrider/vitest` · [docs](https://usestrider.dev))

## Web3 & Blockchain

- [**evmts/tevm-effect**](https://github.com/evmts/tevm-effect) — Effect-native dependency-injected Ethereum virtual machine (TEVM). (`@tevm/effect`)
- [**PaulRBerg/prb-effect**](https://github.com/PaulRBerg/prb-effect) — Effect monorepo providing EVM, Safe smart account, and Next.js utilities. (`@prb/effect-evm`, `@prb/effect-evm-safe` +3 more)

## Effect v3 (Active Legacy)

<details>
<summary>Show 6 active Effect v3 repositories</summary>

- [**Dr-Nikson/effect-grpc**](https://github.com/Dr-Nikson/effect-grpc) — gRPC and Protobuf client/server integration for Effect. (`@dr_nikson/effect-grpc`)
- [**paoloricciuti/tmcp**](https://github.com/paoloricciuti/tmcp) — Effect adapter for building runtime-agnostic Model Context Protocol (MCP) servers. (`@tmcp/adapter-effect` · [docs](https://tmcp.io))
- [**spiko-tech/effect-messaging**](https://github.com/spiko-tech/effect-messaging) — Message broker toolkit for Effect supporting AMQP, NATS, and custom transports. (`@effect-messaging/amqp`, `@effect-messaging/core`, `@effect-messaging/nats` · [docs](https://spiko-tech.github.io/effect-messaging/))
- [**tim-smart/effect-atom**](https://github.com/tim-smart/effect-atom) — Reactive state management toolkit and framework bindings for Effect. (`@effect-atom/atom`, `@effect-atom/atom-react`, `@effect-atom/atom-livestore` · [docs](https://tim-smart.github.io/effect-atom/))
- [**tylerjrbuell/reactive-agents-ts**](https://github.com/tylerjrbuell/reactive-agents-ts) — Auditable, controllable TypeScript framework for reactive AI agents on Effect. (`@reactive-agents/llm-provider`, `@reactive-agents/tools` +25 more · [docs](https://docs.reactiveagents.dev/))
- [**withstudiocms/studiocms**](https://github.com/withstudiocms/studiocms) — Astro-native SSR headless CMS and Effect integration utilities. (`effectify`, `studiocms` +2 more · [docs](https://studiocms.dev))

</details>

---

## Regenerating Locally

```bash
bun install
bun run update            # refresh npm + GitHub data, classify new/changed repos, render README.md
bun run classify -- --all # re-run effect/ai topic classification across all curated repos
bun run render            # re-render README.md and data/llms.txt from cached data
```
