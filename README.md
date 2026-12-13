# Effect Universe

Automated weekly index of active [Effect](https://effect.website) v4 libraries and tooling on npm (`effect@4.2.1`).

> If you want a hand-curated list of talks, articles, and learning resources, see [Marve10s/awesome-effect](https://github.com/Marve10s/awesome-effect).

**152 Repositories** · Updated 2026-12-13 · [Methodology](./METHODOLOGY.md) · [Contributing](./CONTRIBUTING.md)

## Contents

- [AI, Agents & MCP](#ai-agents--mcp) (19)
- [Authentication](#authentication) (3)
- [CLI & Terminal](#cli--terminal) (4)
- [Cloud & Infrastructure](#cloud--infrastructure) (8)
- [Databases & Storage](#databases--storage) (17)
- [Dev Tooling](#dev-tooling) (12)
- [Framework Integrations](#framework-integrations) (7)
- [HTTP, RPC & APIs](#http-rpc--apis) (9)
- [Messaging & Workflows](#messaging--workflows) (10)
- [Observability](#observability) (6)
- [OpenAPI & Codegen](#openapi--codegen) (3)
- [Schema & Utilities](#schema--utilities) (8)
- [SDKs & API Clients](#sdks--api-clients) (12)
- [State & UI](#state--ui) (23)
- [Testing & Browser Automation](#testing--browser-automation) (6)
- [Web3 & Blockchain](#web3--blockchain) (1)
- [Other](#other) (4)

## AI, Agents & MCP

- [**advait/effect-durable-agent**](https://github.com/advait/effect-durable-agent) — Redux-inspired durable AI agent framework on Effect and Cloudflare Durable Objects. (`effect-durable-agent`, `effect-durable-agent-cloudflare`, `effect-durable-agent-celld`)
- [**anomalyco/opencode**](https://github.com/anomalyco/opencode) — Effect client SDK, codemode, and schema-first AI APIs for the OpenCode coding agent. (`@opencode/ai`, `@opencode/codemode`, `@opencode/client` · [docs](https://opencode.ai))
- [**anomalyco/psychoscript**](https://github.com/anomalyco/psychoscript) — Confined, resumable JavaScript sandbox interpreter for executing schema-described tools. (`psychoscript` · [docs](https://psychoscript.com))
- [**basaltbytes/usine**](https://github.com/basaltbytes/usine) — Embeddable Effect layer orchestrator for running coding agents on GitHub issues and PRs. (`@usine/orchestrator` · [docs](https://docs.usine.dev))
- [**betalyra/effect-uai**](https://github.com/betalyra/effect-uai) — Modular Effect building blocks and provider adapters for agentic AI. (`@effect-uai/core`, `@effect-uai/anthropic` +24 more · [docs](https://effect-uai.com))
- [**ByteSliceHQ/spools**](https://github.com/ByteSliceHQ/spools) — Headless Effect backend for custom agent-built business apps with data, auth, search, and APIs. (`@swirls/spools` · [docs](https://spools.codes))
- [**clavia-labs/effect**](https://github.com/clavia-labs/effect) — Effect AI SDK provider packages for OpenAI, Anthropic, Bedrock, and OpenRouter. (`@tardie/ai-openai`, `@tardie/ai-anthropic` +4 more · [docs](https://effect.website))
- [**codeworksh/codework**](https://github.com/codeworksh/codework) — Coding-agent toolkit with unified LLM APIs, schemas, and tool harnesses on Effect. (`@codeworksh/schema` · [docs](https://www.codework.sh))
- [**humanlayer/fold**](https://github.com/humanlayer/fold) — Provider-agnostic, isomorphic Effect AI agent core and provider layers. (`@humanlayer/effect-ai-anthropic`, `@humanlayer/effect-ai-openai` +2 more)
- [**Kilo-Org/kilocode**](https://github.com/Kilo-Org/kilocode) — Generated Effect HttpApi client SDK for the Kilo open-source coding agent platform. (`@kilocode/client` · [docs](https://kilo.ai/))
- [**LionSR/TeXRA**](https://github.com/LionSR/TeXRA) — Unified Effect LLM contract (OpenAI, Anthropic, Gemini) and worldline primitives. (`@texra-ai/llm`, `@texra-ai/worldline` · [docs](https://texra.ai))
- [**smithersai/vibelang**](https://github.com/smithersai/vibelang) — Language and runtime for authoring domain specs that compile and execute on Effect. (`vibelang-runtime`, `vibelang` · [docs](https://vibelang.sh))
- [**spencerbeggs/okfit**](https://github.com/spencerbeggs/okfit) — Open Knowledge Format (OKF) schemas, loading, and validation for agentic docs in Effect. (`@okfit/core`, `@okfit/profiles`)
- [**spencerbeggs/pluginfinity**](https://github.com/spencerbeggs/pluginfinity) — Effect build pipeline compiling AI coding-agent plugins into multiple target formats. (`@pluginfinity/engine`, `@pluginfinity/core` +2 more)
- [**TanStack/ai**](https://github.com/TanStack/ai) — Effect integration for TanStack AI provider-agnostic streaming chat, tools, and agents. (`@tanstack/ai-effect` · [docs](https://tanstack.com/ai/latest))
- [**thomasfosterau/effect-ext**](https://github.com/thomasfosterau/effect-ext) — Effect standard library extensions and AI providers for Cohere, Mistral, Voyage, and ElevenLabs. (`@thomasfosterau/effect-ai-cohere`, `@thomasfosterau/effect-ai-voyage` +9 more · [docs](https://thomasfosterau.github.io/effect-ext/))
- [**usenotra/agentside**](https://github.com/usenotra/agentside) — Serve Markdown to AI agents and A/B test agent content negotiation, built on Effect. (`@usenotra/agentside` · [docs](https://useagentside.com))
- [**xandreeddev/efferent**](https://github.com/xandreeddev/efferent) — Effect evaluation framework for AI agents and models with tasks, graders, gates, and spend tracking. (`@xandreed/evals`, `@xandreed/core`, `@xandreed/sdk` · [docs](https://xandreeddev.github.io/efferent/))
- [**yielded-dev/agent**](https://github.com/yielded-dev/agent) — Agent harness toolkit, sandboxes, and SQL/Cloudflare storage primitives built on Effect AI. (`@yielded/agent`, `@yielded/agent-storage-sql` +11 more · [docs](https://yielded.dev/agent/))

## Authentication

- [**alex-golubev/better-auth-effect-adapter**](https://github.com/alex-golubev/better-auth-effect-adapter) — Better Auth database adapter backed by Effect SQL (PostgreSQL, MySQL, SQLite). (`better-auth-effect`)
- [**thomasfosterau/effect-auth**](https://github.com/thomasfosterau/effect-auth) — Authentication and authorization primitives (Argon2, SQL, SAML, Cloudflare) for Effect. (`@thomasfosterau/effect-auth`, `@thomasfosterau/effect-auth-argon2` +8 more · [docs](https://thomasfosterau.github.io/effect-auth/))
- [**yielded-dev/auth**](https://github.com/yielded-dev/auth) — Composable authentication, OAuth, passkeys, JOSE, and session workflows for Effect. (`@yielded/auth`, `@yielded/oauth` +2 more · [docs](https://yielded.dev/auth/))

## CLI & Terminal

- [**chenxin-yan/crust**](https://github.com/chenxin-yan/crust) — Composable TypeScript CLI framework integration for Effect. (`@crustjs/effect` · [docs](https://crustjs.com))
- [**jdx/usage**](https://github.com/jdx/usage) — Effect integration for the Usage CLI specification format. (`usage-spec-effect` · [docs](https://usage.jdx.dev/spec/integrations/effect))
- [**lloydrichards/effect-boxes**](https://github.com/lloydrichards/effect-boxes) — Functional TUI box layout system and Storybook built with Effect. (`effect-boxes`, `@effect-boxes/storybook` · [docs](https://effect-boxes.lloydrichards.dev))
- [**supabase/cli**](https://github.com/supabase/cli) — Supabase project configuration and CLI utilities using Effect. (`@supabase/config` · [docs](https://supabase.com/docs/reference/cli/about))

## Cloud & Infrastructure

- [**alchemy-run/alchemy**](https://github.com/alchemy-run/alchemy) — Infrastructure as Effects — declarative cloud resources and deployments built on Effect. (`alchemy`, `@alchemy.run/cloudflare-runtime` +40 more · [docs](https://alchemy.run))
- [**alchemy-run/distilled**](https://github.com/alchemy-run/distilled) — Effect-native cloud SDKs for Cloudflare, AWS, Neon, GitHub, and Kubernetes. (`@distilled.cloud/cloudflare`, `@distilled.cloud/aws` +16 more · [docs](https://distilled.cloud))
- [**AryaLabsHQ/domainkit**](https://github.com/AryaLabsHQ/domainkit) — Reviewable custom-domain DNS planning and provisioning for Cloudflare and Vercel in Effect. (`domainkit`, `@domainkit/capsuledb` · [docs](https://domain-kit.dev))
- [**danieljvdm/effect-cf**](https://github.com/danieljvdm/effect-cf) — Effect-native primitives for Cloudflare Workers, platform bindings, and WebTransport. (`effect-cf`, `effect-webtransport`)
- [**floydspace/effect-aws**](https://github.com/floydspace/effect-aws) — Effectful AWS Lambda handlers, S3/SQS clients, and Powertools logger integrations. (`@effect-aws/lambda`, `@effect-aws/client-s3` +3 more · [docs](https://floydspace.github.io/effect-aws/docs/lambda))
- [**kondaurovDev/aws-sdk**](https://github.com/kondaurovDev/aws-sdk) — Code generator producing typed AWS SDK wrappers for Effect. (`@effect-ak/aws-sdk`)
- [**samebase/samebase**](https://github.com/samebase/samebase) — Alchemy deployment dashboard and Convex infrastructure bindings for Effect. (`@samebase/alchemy-convex`, `@samebase/alchemy-kit` · [docs](https://samebase.com))
- [**successkrisz/effect-packages**](https://github.com/successkrisz/effect-packages) — AWS Lambda runtime, OAuth client, and RFC 9457 Problem JSON libraries for Effect. (`effect-lambda`, `@ballatech/effect-oauth-client` +3 more)

## Databases & Storage

- [**bjacobso/triplex**](https://github.com/bjacobso/triplex) — Effect-native fact database for explainable application state. (`@triplex-build/triplex` · [docs](https://triplex.build))
- [**doubleloop-io/effect-mongodb**](https://github.com/doubleloop-io/effect-mongodb) — MongoDB client services and typed toolkit for Effect. (`effect-mongodb`, `@effect-mongodb/services` · [docs](https://doubleloop-io.github.io/effect-mongodb/))
- [**dxos/dxos**](https://github.com/dxos/dxos) — Effect integration for DXOS local-first peer-to-peer protocols and data tooling. (`@dxos/effect`, `@dxos/effect-atom-solid`, `@dxos/effect-zod` · [docs](https://dxos.org))
- [**ismailkarsli/TypeSQL**](https://github.com/ismailkarsli/TypeSQL) — Type-safe raw SQL with instant TypeScript inference and Effect integration. (`@typesql/effect` · [docs](https://typesql.karsli.net/adapters/effect))
- [**lloydrichards/effect-virtual-fs**](https://github.com/lloydrichards/effect-virtual-fs) — Runtime-neutral virtual, in-memory, NFS, and Node FileSystem implementations for Effect. (`@effect-vfs/core`, `@effect-vfs/memory` +3 more · [docs](https://effect-vfs.lloydrichards.dev))
- [**m9tdev/effect-prisma-generator**](https://github.com/m9tdev/effect-prisma-generator) — Prisma generator emitting typed, Effect-native service wrappers with error and transaction handling. (`effect-prisma-generator`)
- [**MapleTechLabs/effect-orm**](https://github.com/MapleTechLabs/effect-orm) — Type-safe ClickHouse, Postgres, SQLite, and MySQL ORM queries for Effect. (`@maple-dev/effect-orm`, `@maple-dev/effect-clickhouse` · [docs](https://effect-orm.maple.dev))
- [**neondatabase/neon-pkgs**](https://github.com/neondatabase/neon-pkgs) — Official Effect SDK and bindings for Neon serverless Postgres. (`@neon/effect` · [docs](https://neon.com))
- [**relsunkaev/effect-qb**](https://github.com/relsunkaev/effect-qb) — Schema-driven, typed SQL query builder for PostgreSQL, MySQL, and SQLite with Effect. (`effect-qb`, `effect-db`)
- [**rjdellecese/confect**](https://github.com/rjdellecese/confect) — Full-stack Effect integration for Convex databases, React, and Foldkit. (`@confect/core`, `@confect/cli` +5 more · [docs](https://confect.dev))
- [**robertf224/party-stack**](https://github.com/robertf224/party-stack) — Effect ontology storage engine with SQL/IndexedDB drivers, secondary indexes, and keyring. (`@party-stack/ontology-storage`, `@party-stack/sql-ontology-storage` +3 more · [docs](https://partystack.dev))
- [**samuelho-dev/prisma-effect-kysely**](https://github.com/samuelho-dev/prisma-effect-kysely) — Generate Kysely-compatible Effect schemas directly from Prisma models. (`prisma-effect-kysely`)
- [**surrealdb/surrealkit**](https://github.com/surrealdb/surrealkit) — Effect v4 schemas for SurrealDB values and an Effect emitter for SurrealKit schemas. (`effect-surrealkit`)
- [**thomasfosterau/legation**](https://github.com/thomasfosterau/legation) — Offline-first typed graph sync engine for Effect with JSON:API, SQL, Svelte, and Cloudflare adapters. (`@thomasfosterau/legation`, `@thomasfosterau/legation-jsonapi` +5 more · [docs](https://thomasfosterau.github.io/legation/))
- [**useairfoil/connector-kit**](https://github.com/useairfoil/connector-kit) — Effect connectors for Arrow Flight, Flight SQL, Apache Iceberg, Kubernetes, and VCR. (`@useairfoil/flight`, `@useairfoil/effect-vcr` +3 more · [docs](https://useairfoil.com))
- [**wannabespace/tamery**](https://github.com/wannabespace/tamery) — Drizzle Effect query builders on node-postgres with scoped transactions and cancellation. (`drizzle-effect` · [docs](https://tamery.app))
- [**yielded-dev/sync**](https://github.com/yielded-dev/sync) — Effect-native realtime synchronization contracts, runtimes, and Cloudflare adapters. (`@yielded/sync`, `@yielded/sync-platform-cloudflare` +2 more)

## Dev Tooling

- [**cevr/effect-oxlint**](https://github.com/cevr/effect-oxlint) — oxlint plugin enforcing Effect-specific lint rules and best practices. (`oxlint-plugin-effect`)
- [**doubleloop-io/oxlint-plugin-effect**](https://github.com/doubleloop-io/oxlint-plugin-effect) — oxlint rule set enforcing Effect coding conventions and safety checks. (`@doubleloop-io/oxlint-plugin-effect` · [docs](https://doubleloop-io.github.io/oxlint-plugin-effect/))
- [**effect-app/libs**](https://github.com/effect-app/libs) — Shared flat ESLint configurations for Effect and Vue monorepos. (`@effect-app/eslint-shared-config`)
- [**ericclemmons/effect-ci**](https://github.com/ericclemmons/effect-ci) — Author portable CI pipelines and workflows using Effect. (`effect-ci` · [docs](https://effect-ci-docs.ericclemmons.workers.dev/))
- [**jagreehal/effect-analyzer**](https://github.com/jagreehal/effect-analyzer) — Static analysis tooling for inspecting Effect code structure and complexity. (`effect-analyzer` · [docs](https://jagreehal.github.io/effect-analyzer/))
- [**lloydrichards/stack-effect**](https://github.com/lloydrichards/stack-effect) — CLI scaffolder and catalog tooling for Effect applications with composable modules. (`@stack-effect/author` · [docs](https://stack-effect.lloydrichards.dev))
- [**mpsuesser/effect-oxlint**](https://github.com/mpsuesser/effect-oxlint) — Author custom oxlint rules using Effect v4. (`effect-oxlint`)
- [**mpsuesser/enfect**](https://github.com/mpsuesser/enfect) — Oxlint plugin and coding-agent rules enforcing Effect-first development conventions. (`@enfect/oxlint`)
- [**nikelborm/effect-garden**](https://github.com/nikelborm/effect-garden) — oxlint plugin enforcing clean Effect import conventions. (`oxlint-plugin-effect-imports` · [docs](https://effect.website))
- [**savvy-web/systems**](https://github.com/savvy-web/systems) — Shared Effect utilities and GitHub Action builder tooling for Silk Suite repositories. (`@savvy-web/silk-effects`, `@savvy-web/github-action-builder`)
- [**stickerdaniel/saas-starter**](https://github.com/stickerdaniel/saas-starter) — ESLint plugin with rules for Effect, Svelte 5 runes, SvelteKit SSR, and Playwright. (`eslint-plugin-saas-starter` · [docs](https://saas.daniel.sticker.name))
- [**Tradedal/biome-effect-linting-rules**](https://github.com/Tradedal/biome-effect-linting-rules) — Biome Grit lint rules enforcing pure, declarative Effect TypeScript composition. (`linteffect`)

## Framework Integrations

- [**artisanstreet/svelte-effect-runtime**](https://github.com/artisanstreet/svelte-effect-runtime) — Effect managed runtime integration for Svelte applications. (`svelte-effect-runtime` · [docs](https://barekey.dev/docs/ser))
- [**craft-ts/craft-ts**](https://github.com/craft-ts/craft-ts) — Angular state management library with Effect, Stream, and i18n integrations. (`@craft-ts/i18n-effect`, `@craft-ts/effect`, `@craft-ts/stream-effect` · [docs](https://craft-ts.github.io/craft/))
- [**get-brickkit/brick**](https://github.com/get-brickkit/brick) — Full-stack backend framework on Bun and Effect with validated actions, CRUD, and events. (`@brickkit/core` · [docs](https://brickkit.dev))
- [**justinwaite/react-router-effect**](https://github.com/justinwaite/react-router-effect) — Effect v4 bindings for React Router framework-mode loaders, actions, and typed redirects. (`react-router-effect`)
- [**nounder/effect-start**](https://github.com/nounder/effect-start) — Declarative full-stack web application framework built on Effect. (`effect-start`)
- [**PatrickOgilvie/popcomputer-web**](https://github.com/PatrickOgilvie/popcomputer-web) — Batteries-included full-stack Effect framework for Cloudflare Workers. (`@popcomputer/web` · [docs](https://web.popcomputer.com))
- [**thomasfosterau/effect-svelte**](https://github.com/thomasfosterau/effect-svelte) — Svelte and SvelteKit integration bindings for Effect. (`@thomasfosterau/effect-svelte`, `@thomasfosterau/effect-sveltekit`)

## HTTP, RPC & APIs

- [**gjermundgaraba/effect-actions**](https://github.com/gjermundgaraba/effect-actions) — Define Effect actions once and expose them over HTTP, MCP, AI toolkits, and CLIs. (`@gjermundgaraba/effect-actions`, `@gjermundgaraba/effect-actions-better-auth`)
- [**jambudipa/spider**](https://github.com/jambudipa/spider) — Resumable web scraping framework with middleware support built on Effect. (`@jambudipa/spider`)
- [**middleapi/orpc**](https://github.com/middleapi/orpc) — Official Effect integration for oRPC end-to-end typesafe APIs. (`@orpc/effect` · [docs](https://orpc.dev))
- [**modevol-com/gqloom**](https://github.com/modevol-com/gqloom) — Build type-safe GraphQL schemas and resolvers directly from Effect Schema. (`@gqloom/effect` · [docs](https://gqloom.dev/))
- [**monarcode/effetch**](https://github.com/monarcode/effetch) — Schema-driven HTTP client helpers built on Effect v4 HttpClient. (`@monarcode/effetch` · [docs](https://effetch.monarcode.dev))
- [**monarcode/effetch-query**](https://github.com/monarcode/effetch-query) — Effect v4 queries and mutations inspired by TanStack Query with caching and invalidation. (`@monarcode/effetch-query` · [docs](https://effetch-query.monarcode.dev))
- [**ShivaeDev/platform**](https://github.com/ShivaeDev/platform) — Shared Effect application stack packages for HTTP, identity, testing, and reconcilers. (`@shivaedev/platform`, `@shivaedev/admin` +34 more)
- [**thomasfosterau/effect-jsonapi**](https://github.com/thomasfosterau/effect-jsonapi) — Build specification-compliant JSON:API servers and responses in Effect. (`@thomasfosterau/effect-jsonapi`)
- [**utopyin/effect-orpc**](https://github.com/utopyin/effect-orpc) — Effect integration utilities for oRPC procedures and clients. (`effect-orpc`)

## Messaging & Workflows

- [**cevr/effect-encore**](https://github.com/cevr/effect-encore) — Declarative actors and durable workflows built for @effect/cluster. (`effect-encore`)
- [**CodeForBreakfast/eventsourcing**](https://github.com/CodeForBreakfast/eventsourcing) — Event sourcing stores (incl. Postgres) and ESLint rules built on Effect. (`@codeforbreakfast/eslint-effect`, `@codeforbreakfast/eventsourcing-store` +17 more)
- [**erikshestopal/effect-inngest**](https://github.com/erikshestopal/effect-inngest) — Build durable, type-safe background workflows with Effect and Inngest. (`effect-inngest`)
- [**gingerhendrix/streamsy**](https://github.com/gingerhendrix/streamsy) — Effect-first Durable Streams protocol, storage contracts, and projections toolkit. (`@streamsy/core`, `@streamsy/projection` · [docs](https://streamsy.dev))
- [**golemcloud/golem**](https://github.com/golemcloud/golem) — Durable WASM execution runtime for Effect v4 agents with sagas, snapshots, RPC, and storage. (`@golemcloud/effect-golem` · [docs](https://learn.golem.cloud/))
- [**rivet-dev/rivet**](https://github.com/rivet-dev/rivet) — Effect bindings for Rivet, a high-density orchestrator for stateful and agentic workloads. (`@rivetkit/effect` · [docs](https://www.rivet.dev))
- [**smithersai/smithers**](https://github.com/smithersai/smithers) — Durable TypeScript workflows with incremental build-style caching for coding agents. (`@smthrs/flows`, `@smthrs/crypto` +36 more · [docs](https://smithers.sh))
- [**spiko-tech/effect-messaging**](https://github.com/spiko-tech/effect-messaging) — Message broker toolkit for Effect supporting AMQP/RabbitMQ and NATS. (`@effect-messaging/amqp`, `@effect-messaging/core`, `@effect-messaging/nats` · [docs](https://spiko-tech.github.io/effect-messaging/))
- [**TeamSpringbird/effect-temporal**](https://github.com/TeamSpringbird/effect-temporal) — Run effect/workflow programs, activities, schedules, and sagas on Temporal. (`@springbird/effect-temporal` · [docs](https://www.effect-temporal.com))
- [**TeamWarp/effect-mq**](https://github.com/TeamWarp/effect-mq) — Effect-native background jobs with schema-first queues, workers, Redis, and Postgres stores. (`effect-mq` · [docs](https://www.effect-mq.com))

## Observability

- [**cevr/effect-wide-event**](https://github.com/cevr/effect-wide-event) — Structured wide-event logging per request for Effect applications. (`effect-wide-event`)
- [**evloghq/evlog**](https://github.com/evloghq/evlog) — TypeScript structured logger and wide-event drain pipeline with optional Effect integration. (`evlog` · [docs](https://evlog.dev))
- [**getsentry/sentry-javascript**](https://github.com/getsentry/sentry-javascript) — Official Sentry error tracking and tracing integration for Effect. (`@sentry/effect` · [docs](https://sentry.io))
- [**jagreehal/autotel**](https://github.com/jagreehal/autotel) — Zero-boilerplate OpenTelemetry instrumentation integration for Effect. (`autotel-effect` · [docs](https://jagreehal.github.io/autotel/))
- [**MapleTechLabs/maple**](https://github.com/MapleTechLabs/maple) — Effect SDK and Alchemy bindings for the Maple OpenTelemetry observability platform. (`@maple-dev/effect-sdk`, `@maple-dev/alchemy` · [docs](https://maple.dev/docs/sdks/effect))
- [**third774/cloudflare-effect-tracer**](https://github.com/third774/cloudflare-effect-tracer) — Export Effect OpenTelemetry traces to Cloudflare Workers Observability dashboards. (`cloudflare-effect-tracer`)

## OpenAPI & Codegen

- [**Hebilicious/acidcat**](https://github.com/Hebilicious/acidcat) — Language-neutral application capability catalog and Effect runtime bindings. (`@acid-cat/core-effect` · [docs](https://acidcat.hebilicious.workers.dev/))
- [**MatejBransky/utilize-schema**](https://github.com/MatejBransky/utilize-schema) — Generate type-safe Effect Schema codecs and TypeScript types from JSON Schema. (`@utilize/effect` · [docs](https://matejbransky.github.io/utilize-schema/))
- [**orval-labs/orval**](https://github.com/orval-labs/orval) — Generate type-safe Effect HTTP clients from OpenAPI v3 and Swagger v2 specifications. (`@orval/effect` · [docs](https://orval.dev/docs/guides/effect))

## Schema & Utilities

- [**btravstack/unthrown**](https://github.com/btravstack/unthrown) — Effect interop bridge for Unthrown typed errors-as-values and Exit/Result channels. (`@unthrown/effect` · [docs](https://btravstack.github.io/unthrown/))
- [**complexdatacollective/network-canvas-monorepo**](https://github.com/complexdatacollective/network-canvas-monorepo) — Effect data pipeline for exporting Network Canvas interview graphs to CSV and GraphML. (`@codaco/network-exporters`)
- [**just-be-dev/effect-typed-id**](https://github.com/just-be-dev/effect-typed-id) — Effect TypeScript implementation of the TypeID specification. (`@just-be/effect-typed-id`)
- [**parischap/effect-libs**](https://github.com/parischap/effect-libs) — Effect utilities for pretty-printing, ANSI styling, date/number parsing, and conversions. (`@parischap/pretty-print`, `@parischap/effect-lib` +2 more)
- [**rjdellecese/effect-units**](https://github.com/rjdellecese/effect-units) — Type-safe physical quantities and unit conversions for Effect. (`effect-units`)
- [**scenesystems/theoria**](https://github.com/scenesystems/theoria) — Effect-native libraries for content hashing, signing, math, DSP, and search. (`@scenesystems/digest`, `@scenesystems/effect-search` +7 more · [docs](https://theoria.scenesystems.io))
- [**spencerbeggs/effected**](https://github.com/spencerbeggs/effected) — Practical Effect utilities for globs, workspaces, config files, and runtime plumbing. (`@effected/glob`, `@effected/workspaces` +47 more)
- [**thomasfosterau/effect-parse**](https://github.com/thomasfosterau/effect-parse) — Nom/Winnow-inspired parser combinators for text, bytes, bits, and streams with Effect Schema. (`@thomasfosterau/effect-parse` · [docs](https://thomasfosterau.github.io/effect-parse/))

## SDKs & API Clients

- [**forcedotcom/salesforcedx-vscode**](https://github.com/forcedotcom/salesforcedx-vscode) — Effect service wrapper over Octokit for GitHub REST and GraphQL APIs. (`@salesforce/octokit-effect` · [docs](https://developer.salesforce.com/tools/vscode))
- [**fwal/effect-firebase**](https://github.com/fwal/effect-firebase) — Firebase client, Admin SDK, mock, and Cloud Functions adapters for Effect. (`@effect-firebase/admin`, `effect-firebase` +2 more)
- [**gjermundgaraba/clankerbox**](https://github.com/gjermundgaraba/clankerbox) — Effect API contract and SDK client for forkable, checkpointed coding VMs. (`@gjermundgaraba/clankerbox-sdk`)
- [**grom-dev/effect-tg**](https://github.com/grom-dev/effect-tg) — Effectful TypeScript library for building Telegram bots. (`@grom.js/effect-tg`)
- [**NeonTechSpace/Fluxerly.js**](https://github.com/NeonTechSpace/Fluxerly.js) — Effect-based TypeScript SDK for building Fluxer bots. (`@neontechspace/fluxerly` · [docs](https://fluxerly.neontechspace.com/))
- [**pc-style/x-md**](https://github.com/pc-style/x-md) — Typed Effect client for fetching public X posts, profiles, and search as Markdown or JSON. (`mdfromx` · [docs](https://mdfromx.com/docs/sdk))
- [**putdotio/putio-sdk-typescript**](https://github.com/putdotio/putio-sdk-typescript) — Official TypeScript SDK for the put.io API built with Effect. (`@putdotio/sdk` · [docs](https://devs.put.io))
- [**soulfiremc-com/SoulFire**](https://github.com/soulfiremc-com/SoulFire) — Effect-first Minecraft gameplay automation runner for the official SoulFire SDK. (`@soulfiremc/beat-game` · [docs](https://soulfiremc.com/docs/sdk/automation))
- [**thomasfosterau/effect-wikimedia**](https://github.com/thomasfosterau/effect-wikimedia) — Typed Effect clients for Wikipedia, Wikidata, Wikimedia Commons, WDQS, and wikitext. (`@thomasfosterau/effect-wikimedia` · [docs](https://thomasfosterau.github.io/effect-wikimedia/))
- [**tim-smart/dfx**](https://github.com/tim-smart/dfx) — Type-safe Discord API and gateway library built on Effect. (`dfx`)
- [**timmo001/system-bridge**](https://github.com/timmo001/system-bridge) — Effect client library for interacting with System Bridge host telemetry and controls. (`@timmo001/effect-system-bridge` · [docs](https://system-bridge.timmo.dev))
- [**tobimori/effect-attio**](https://github.com/tobimori/effect-attio) — Schema-driven, strongly typed Effect SDK for the Attio CRM REST API. (`effect-attio`)

## State & UI

- [**cevr/effect-machine**](https://github.com/cevr/effect-machine) — Schema-first finite state machines for Effect. (`effect-machine`)
- [**djobbo/arona**](https://github.com/djobbo/arona) — Custom Effect UI renderer and core framework for interactive Discord and Slack bots. (`@arona/core` · [docs](https://djobbo.github.io/arona/))
- [**doeixd/foldkit-plus**](https://github.com/doeixd/foldkit-plus) — Extensions and Elm-architecture primitives for Foldkit apps, sync, and WebMCP. (`foldkit-primitives`, `foldkit-mixins-surface` +36 more · [docs](https://foldkit-plus.pages.dev/primitives))
- [**falkara/workspace**](https://github.com/falkara/workspace) — Effect-based interface design token library for WCAG color contrast and fluid typography. (`@falkara/presentation`)
- [**foldkit/foldkit**](https://github.com/foldkit/foldkit) — Elm-inspired TypeScript frontend framework built natively on Effect. (`foldkit` · [docs](https://foldkit.dev))
- [**frondruntime/frond**](https://github.com/frondruntime/frond) — Effect-powered frontend runtime with MobX-facing node state, React bindings, and devtools. (`@frondruntime/core`, `@frondruntime/react`, `@frondruntime/devtools` · [docs](https://frondruntime.dev))
- [**GriddleGriddle/Griddle**](https://github.com/GriddleGriddle/Griddle) — Headless Effect UI grid core and plugin architecture for data tables. (`griddle-effect`)
- [**humanlayer/effect-machine**](https://github.com/humanlayer/effect-machine) — Schema-first finite state machines for Effect. (`@humanlayer/effect-machine`)
- [**ilhajs/ilha**](https://github.com/ilhajs/ilha) — Lightweight generator-first islands web UI library and SDK powered by Effect. (`ilha`, `@ilha/ui-sdk`, `@ilha/model` · [docs](https://ilha.build/))
- [**jarrednorrisdev/effect-atom-svelte**](https://github.com/jarrednorrisdev/effect-atom-svelte) — Svelte 5 reactive bindings and devtools for Effect Atom with async SSR and hydration. (`effect-atom-svelte`, `effect-atom-svelte-devtools` · [docs](https://atom.jarrednorris.dev))
- [**lucas-barake/effect-form**](https://github.com/lucas-barake/effect-form) — Type-safe forms built with Effect Schema for React and Solid. (`@lucas-barake/effect-form`, `@lucas-barake/effect-form-react`, `@lucas-barake/effect-form-solid`)
- [**nstudio/ns-effect-ui**](https://github.com/nstudio/ns-effect-ui) — NativeScript hosts and platform services for @effect/ui across iOS, Android, macOS, Windows, and Linux. (`@nstudio/nativescript-effect-ui`)
- [**octanejs/octane**](https://github.com/octanejs/octane) — Effect Atom reactive state bindings for the Octane compiled UI framework. (`@octanejs/effect-atom` · [docs](https://octanejs.dev))
- [**pkishorez/monorepo**](https://github.com/pkishorez/monorepo) — React hooks for running Effect with TanStack Query, plus tracer, RPC, and WebRTC utilities. (`use-effect-ts`, `@kestack/effect-tracer` +6 more)
- [**savkelita/tea-effect**](https://github.com/savkelita/tea-effect) — The Elm Architecture (TEA) implementation for TypeScript powered by Effect. (`tea-effect` · [docs](https://savkelita.github.io/tea-effect/))
- [**simshanith/lit-ui-router**](https://github.com/simshanith/lit-ui-router) — Effect SubscriptionRef bindings and Lit ReactiveControllers for UI-Router. (`lit-ui-router-effect`, `ui-router-effect` · [docs](https://lit-ui-router.dev/packages/lit-ui-router-effect))
- [**statelyai/xstate**](https://github.com/statelyai/xstate) — Official Effect integration for XState state machines, statecharts, and actors. (`@xstate/effect` · [docs](https://stately.ai/docs))
- [**stefvw93/weft**](https://github.com/stefvw93/weft) — Reactive DOM library, router, and SSR renderer where every node is an Effect. (`@weftui/dom`, `@weftui/core`, `@weftui/router` · [docs](https://weftui.dev))
- [**tanvesh01/effect-swiftui**](https://github.com/tanvesh01/effect-swiftui) — Render Effect UI components natively in macOS and iOS SwiftUI apps. (`effect-swiftui` · [docs](https://tanvesh01.github.io/effect-swiftui/))
- [**typeonce-dev/effect-machine**](https://github.com/typeonce-dev/effect-machine) — Schema-first state machines, statecharts, React bindings, and devtools for Effect. (`@typeonce/effect-machine`, `@typeonce/effect-machine-react` +2 more · [docs](https://effect-machine.typeonce.dev))
- [**ueberBrot/effect-api-query**](https://github.com/ueberBrot/effect-api-query) — Type-safe TanStack Query hooks derived from Effect RPC and HTTP API contracts. (`@ueberbrot/effect-api-query` · [docs](https://ueberbrot.github.io/effect-api-query/))
- [**voidhashcom/effect-query**](https://github.com/voidhashcom/effect-query) — Effect adapter for TanStack Query across React, Vue, Solid, and Svelte. (`effect-query`)
- [**wardiclabs/wardic**](https://github.com/wardiclabs/wardic) — Animation engine with a Motion-compatible API built on Effect for DOM, Foldkit, and Three. (`@wardic/core`, `@wardic/dom` +4 more · [docs](https://wardic.dev))

## Testing & Browser Automation

- [**Jobflow-io/effect-playwright**](https://github.com/Jobflow-io/effect-playwright) — Playwright browser automation wrapper for Effect. (`effect-playwright` · [docs](https://jobflow-io.github.io/effect-playwright/))
- [**leonitousconforti/efffrida**](https://github.com/leonitousconforti/efffrida) — Effect compatibility layers (Vitest pool, SQL, RPC) for Frida instrumentation. (`@efffrida/vitest-pool`, `@efffrida/sql` +5 more)
- [**systemfsoftware/stryker-js-effect**](https://github.com/systemfsoftware/stryker-js-effect) — Effect 4 mutation testing framework and RPC plugin boundary for Vitest and V8. (`@systemfsoftware/stryker-js-plugin-interface` · [docs](https://systemfsoftware.com))
- [**systemfsoftware/systemfsoftware**](https://github.com/systemfsoftware/systemfsoftware) — Gherkin BDD testing, simulation kernel, and oxlint Effect Schema plugins. (`@systemfsoftware/effect-gherkin-spec`, `@systemfsoftware/effect-cell-types` +31 more)
- [**tatemz/effect-bdd**](https://github.com/tatemz/effect-bdd) — Effect-native BDD test runner for Gherkin feature files. (`effect-bdd`)
- [**usestrider/strider**](https://github.com/usestrider/strider) — Browser automation for Effect driving Chromium, Firefox, and WebKit for scripts, tests, and agents. (`@usestrider/browser`, `@usestrider/vitest` · [docs](https://usestrider.dev))

## Web3 & Blockchain

- [**PaulRBerg/prb-effect**](https://github.com/PaulRBerg/prb-effect) — Effect monorepo providing EVM, Safe smart account, and Next.js utilities. (`@prb/effect-evm`, `@prb/effect-next` +3 more)

## Other

- [**astro-ascendant/ascendant-ts**](https://github.com/astro-ascendant/ascendant-ts) — Effect-native TypeScript library for sidereal astrology and ephemeris calculations. (`astro-ascendant` · [docs](https://astro-ascendant.vercel.app))
- [**denny-il/ffmpegu**](https://github.com/denny-il/ffmpegu) — Effect-native FFmpeg and FFprobe services with typed, composable command builders. (`ffmpegu`)
- [**fedeya/corte**](https://github.com/fedeya/corte) — Programmable video, 3D, audio, and motion-graphics studio in TypeScript built with Effect. (`corte-video` · [docs](https://corte.fedeya.sh))
- [**fiws/effect-libreoffice**](https://github.com/fiws/effect-libreoffice) — Document format conversion wrapper around LibreOffice for Effect. (`effect-libreoffice` · [docs](https://fiws.github.io/effect-libreoffice/))
