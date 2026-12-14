# Effect Universe

Automated weekly community index of active [Effect](https://effect.website) v4 libraries and tooling on npm (`effect@4.2.1`).

> If you want a hand-curated list of talks, articles, and learning resources, see [Marve10s/awesome-effect](https://github.com/Marve10s/awesome-effect).

**155 Repositories** · Updated 2026-12-14 · [Methodology](./METHODOLOGY.md) · [Contributing](./CONTRIBUTING.md) · [Catalog JSON](./data/catalog.json) · [llms.txt](./llms.txt)

## Contents

- [AI, Agents & MCP](#ai-agents--mcp) (18)
- [Authentication](#authentication) (3)
- [CLI & Terminal](#cli--terminal) (4)
- [Cloud & Infrastructure](#cloud--infrastructure) (9)
- [Databases & Storage](#databases--storage) (16)
- [Dev Tooling](#dev-tooling) (13)
- [Framework Integrations](#framework-integrations) (9)
- [HTTP, RPC & APIs](#http-rpc--apis) (8)
- [Messaging & Workflows](#messaging--workflows) (10)
- [Observability](#observability) (6)
- [OpenAPI & Codegen](#openapi--codegen) (3)
- [Schema & Utilities](#schema--utilities) (7)
- [SDKs & API Clients](#sdks--api-clients) (12)
- [State & UI](#state--ui) (25)
- [Testing & Browser Automation](#testing--browser-automation) (6)
- [Web3 & Blockchain](#web3--blockchain) (1)
- [Other](#other) (5)

## AI, Agents & MCP

- [**anomalyco/opencode**](https://github.com/anomalyco/opencode) · `@opencode/ai`, `@opencode/codemode`, `@opencode/client` · [docs](https://opencode.ai)\
  Effect client SDK, codemode, and schema-first AI APIs for the OpenCode coding agent.
- [**anomalyco/psychoscript**](https://github.com/anomalyco/psychoscript) · `psychoscript` · [docs](https://psychoscript.com)\
  Confined, resumable JavaScript sandbox interpreter for executing schema-described tools.
- [**basaltbytes/usine**](https://github.com/basaltbytes/usine) · `@usine/orchestrator` · [docs](https://docs.usine.dev)\
  Embeddable Effect layer orchestrator for running coding agents on GitHub issues and PRs.
- [**betalyra/effect-uai**](https://github.com/betalyra/effect-uai) · `@effect-uai/core`, `@effect-uai/anthropic` +24 more · [docs](https://effect-uai.com)\
  Modular Effect building blocks and provider adapters for agentic AI.
- [**ByteSliceHQ/spools**](https://github.com/ByteSliceHQ/spools) · `@swirls/spools` · [docs](https://spools.codes)\
  Headless Effect backend for custom agent-built business apps with data, auth, search, and APIs.
- [**clavia-labs/effect**](https://github.com/clavia-labs/effect) · `@tardie/ai-openai`, `@tardie/ai-openai-compat` +4 more · [docs](https://effect.website)\
  Effect AI SDK provider packages for OpenAI, Anthropic, Bedrock, and OpenRouter.
- [**codeworksh/codework**](https://github.com/codeworksh/codework) · `@codeworksh/schema` · [docs](https://www.codework.sh)\
  Coding-agent toolkit with unified LLM APIs, schemas, and tool harnesses on Effect.
- [**humanlayer/fold**](https://github.com/humanlayer/fold) · `@humanlayer/effect-branded-id` +3 more\
  Effect-native, provider-agnostic agent core with an optional coding agent, CLI, and TUI for multiple model providers.
- [**julia-script/effect-harness**](https://github.com/julia-script/effect-harness) · `effect-harness`\
  Durable, restartable AI agent loop built on Effect, with schema-typed tools, RPC client/server, and multi-provider model support.
- [**Kilo-Org/kilocode**](https://github.com/Kilo-Org/kilocode) · `@kilocode/client` · [docs](https://kilo.ai/)\
  Generated Effect HttpApi client SDK for the Kilo open-source coding agent platform.
- [**LionSR/TeXRA**](https://github.com/LionSR/TeXRA) · `@texra-ai/llm`, `@texra-ai/worldline` · [docs](https://texra.ai)\
  Unified Effect LLM contract (OpenAI, Anthropic, Gemini) and worldline primitives.
- [**smithersai/vibelang**](https://github.com/smithersai/vibelang) · `vibelang-runtime`, `vibelang` · [docs](https://vibelang.sh)\
  Language and runtime for authoring domain specs that compile and execute on Effect.
- [**spencerbeggs/okfit**](https://github.com/spencerbeggs/okfit) · `@okfit/core`, `@okfit/profiles`\
  Open Knowledge Format (OKF) schemas, loading, and validation for agentic docs in Effect.
- [**TanStack/ai**](https://github.com/TanStack/ai) · `@tanstack/ai-effect` · [docs](https://tanstack.com/ai/latest)\
  Effect integration for TanStack AI provider-agnostic streaming chat, tools, and agents.
- [**thomasfosterau/effect-ext**](https://github.com/thomasfosterau/effect-ext) · `@thomasfosterau/effect-ai-cohere` +10 more · [docs](https://thomasfosterau.github.io/effect-ext/)\
  Effect standard library extensions and AI providers for Cohere, Mistral, Voyage, and ElevenLabs.
- [**usenotra/agentside**](https://github.com/usenotra/agentside) · `@usenotra/agentside` · [docs](https://useagentside.com)\
  Serve Markdown to AI agents and A/B test agent content negotiation, built on Effect.
- [**xandreeddev/efferent**](https://github.com/xandreeddev/efferent) · `@xandreed/evals`, `@xandreed/core`, `@xandreed/sdk` · [docs](https://xandreeddev.github.io/efferent/)\
  Effect evaluation framework for AI agents and models with tasks, graders, gates, and spend tracking.
- [**yielded-dev/agent**](https://github.com/yielded-dev/agent) · `@yielded/agent`, `@yielded/agent-storage-sql` +11 more · [docs](https://yielded.dev/agent/)\
  Agent harness toolkit, sandboxes, and SQL/Cloudflare storage primitives built on Effect AI.

## Authentication

- [**alex-golubev/better-auth-effect-adapter**](https://github.com/alex-golubev/better-auth-effect-adapter) · `better-auth-effect`\
  Better Auth database adapter backed by Effect SQL (PostgreSQL, MySQL, SQLite).
- [**thomasfosterau/effect-auth**](https://github.com/thomasfosterau/effect-auth) · `@thomasfosterau/effect-auth` +9 more · [docs](https://thomasfosterau.github.io/effect-auth/)\
  Authentication and authorization primitives (Argon2, SQL, SAML, Cloudflare) for Effect.
- [**yielded-dev/auth**](https://github.com/yielded-dev/auth) · `@yielded/auth`, `@yielded/oauth`, `@yielded/jose` +1 more · [docs](https://yielded.dev/auth/)\
  Composable authentication, OAuth, passkeys, JOSE, and session workflows for Effect.

## CLI & Terminal

- [**chenxin-yan/crust**](https://github.com/chenxin-yan/crust) · `@crustjs/effect` · [docs](https://crustjs.com)\
  Composable TypeScript CLI framework integration for Effect.
- [**jdx/usage**](https://github.com/jdx/usage) · `usage-spec-effect` · [docs](https://usage.jdx.dev/spec/integrations/effect)\
  Effect integration for the Usage CLI specification format.
- [**lloydrichards/effect-boxes**](https://github.com/lloydrichards/effect-boxes) · `effect-boxes`, `@effect-boxes/storybook` · [docs](https://effect-boxes.lloydrichards.dev)\
  Functional TUI box layout system and Storybook built with Effect.
- [**supabase/cli**](https://github.com/supabase/cli) · `@supabase/config` · [docs](https://supabase.com/docs/reference/cli/about)\
  Supabase project configuration and CLI utilities using Effect.

## Cloud & Infrastructure

- [**alchemy-run/alchemy**](https://github.com/alchemy-run/alchemy) · `alchemy`, `@alchemy.run/cloudflare-runtime` +40 more · [docs](https://alchemy.run)\
  Infrastructure as Effects — declarative cloud resources and deployments built on Effect.
- [**alchemy-run/distilled**](https://github.com/alchemy-run/distilled) · `@distilled.cloud/cloudflare` +17 more · [docs](https://distilled.cloud)\
  Effect-native cloud SDKs for Cloudflare, AWS, Neon, GitHub, and Kubernetes.
- [**AryaLabsHQ/domainkit**](https://github.com/AryaLabsHQ/domainkit) · `domainkit`, `@domainkit/capsuledb` · [docs](https://domain-kit.dev)\
  Reviewable custom-domain DNS planning and provisioning for Cloudflare and Vercel in Effect.
- [**clowder-run/clowder**](https://github.com/clowder-run/clowder) · `@clowder-run/alchemy` · [docs](https://clowder.run/docs/iac/alchemy)\
  Alchemy provider for deploying projects, containers, Compose apps and buckets to self-hosted Uncloud clusters from TypeScript.
- [**danieljvdm/effect-cf**](https://github.com/danieljvdm/effect-cf) · `effect-cf`, `effect-webtransport`\
  Effect-native primitives for Cloudflare Workers, platform bindings, and WebTransport.
- [**floydspace/effect-aws**](https://github.com/floydspace/effect-aws) · `@effect-aws/lambda`, `@effect-aws/commons` +3 more · [docs](https://floydspace.github.io/effect-aws/docs/lambda)\
  Effectful AWS Lambda handlers, S3/SQS clients, and Powertools logger integrations.
- [**kondaurovDev/aws-sdk**](https://github.com/kondaurovDev/aws-sdk) · `@effect-ak/aws-sdk`\
  Code generator producing typed AWS SDK wrappers for Effect.
- [**samebase/samebase**](https://github.com/samebase/samebase) · `@samebase/alchemy-convex`, `@samebase/alchemy-kit` · [docs](https://samebase.com)\
  Alchemy deployment dashboard and Convex infrastructure bindings for Effect.
- [**successkrisz/effect-packages**](https://github.com/successkrisz/effect-packages) · `effect-lambda`, `@ballatech/effect-oauth-client` +3 more\
  AWS Lambda runtime, OAuth client, and RFC 9457 Problem JSON libraries for Effect.

## Databases & Storage

- [**bjacobso/triplex**](https://github.com/bjacobso/triplex) · `@triplex-build/triplex` · [docs](https://triplex.build)\
  Effect-native fact database for explainable application state.
- [**doubleloop-io/effect-mongodb**](https://github.com/doubleloop-io/effect-mongodb) · `effect-mongodb`, `@effect-mongodb/services` · [docs](https://doubleloop-io.github.io/effect-mongodb/)\
  MongoDB client services and typed toolkit for Effect.
- [**dxos/dxos**](https://github.com/dxos/dxos) · `@dxos/effect`, `@dxos/effect-atom-solid`, `@dxos/effect-zod` · [docs](https://dxos.org)\
  Effect integration for DXOS local-first peer-to-peer protocols and data tooling.
- [**ismailkarsli/TypeSQL**](https://github.com/ismailkarsli/TypeSQL) · `@typesql/effect` · [docs](https://typesql.karsli.net/adapters/effect)\
  Type-safe raw SQL with instant TypeScript inference and Effect integration.
- [**lloydrichards/effect-virtual-fs**](https://github.com/lloydrichards/effect-virtual-fs) · `@effect-vfs/core`, `@effect-vfs/memory` +3 more · [docs](https://effect-vfs.lloydrichards.dev)\
  Runtime-neutral virtual, in-memory, NFS, and Node FileSystem implementations for Effect.
- [**m9tdev/effect-prisma-generator**](https://github.com/m9tdev/effect-prisma-generator) · `effect-prisma-generator`\
  Prisma generator emitting typed, Effect-native service wrappers with error and transaction handling.
- [**MapleTechLabs/effect-orm**](https://github.com/MapleTechLabs/effect-orm) · `@maple-dev/effect-orm`, `@maple-dev/effect-clickhouse` · [docs](https://effect-orm.maple.dev)\
  Type-safe ClickHouse, Postgres, SQLite, and MySQL ORM queries for Effect.
- [**neondatabase/neon-pkgs**](https://github.com/neondatabase/neon-pkgs) · `@neon/effect` · [docs](https://neon.com)\
  Official Effect SDK and bindings for Neon serverless Postgres.
- [**realms-labs/effect-zero**](https://github.com/realms-labs/effect-zero) · `effect-zero`\
  Effect-based custom mutators for the Rocicorp Zero sync engine, with client and server transactions and push endpoint handling.
- [**relsunkaev/effect-qb**](https://github.com/relsunkaev/effect-qb) · `effect-qb`, `effect-db`\
  Schema-driven, typed SQL query builder for PostgreSQL, MySQL, and SQLite with Effect.
- [**robertf224/party-stack**](https://github.com/robertf224/party-stack) · `@party-stack/ontology-storage` +4 more · [docs](https://partystack.dev)\
  Effect ontology storage engine with SQL/IndexedDB drivers, secondary indexes, and keyring.
- [**samuelho-dev/prisma-effect-kysely**](https://github.com/samuelho-dev/prisma-effect-kysely) · `prisma-effect-kysely`\
  Generate Kysely-compatible Effect schemas directly from Prisma models.
- [**surrealdb/surrealkit**](https://github.com/surrealdb/surrealkit) · `effect-surrealkit`\
  Effect v4 schemas for SurrealDB values and an Effect emitter for SurrealKit schemas.
- [**useairfoil/connector-kit**](https://github.com/useairfoil/connector-kit) · `@useairfoil/flight`, `@useairfoil/effect-vcr` +3 more · [docs](https://useairfoil.com)\
  Effect connectors for Arrow Flight, Flight SQL, Apache Iceberg, Kubernetes, and VCR.
- [**wannabespace/tamery**](https://github.com/wannabespace/tamery) · `drizzle-effect` · [docs](https://tamery.app)\
  Drizzle Effect query builders on node-postgres with scoped transactions and cancellation.
- [**yielded-dev/sync**](https://github.com/yielded-dev/sync) · `@yielded/sync`, `@yielded/sync-platform-cloudflare` +2 more\
  Effect-native realtime synchronization contracts, runtimes, and Cloudflare adapters.

## Dev Tooling

- [**cevr/effect-oxlint**](https://github.com/cevr/effect-oxlint) · `oxlint-plugin-effect`\
  oxlint plugin enforcing Effect-specific lint rules and best practices.
- [**doubleloop-io/oxlint-plugin-effect**](https://github.com/doubleloop-io/oxlint-plugin-effect) · `@doubleloop-io/oxlint-plugin-effect` · [docs](https://doubleloop-io.github.io/oxlint-plugin-effect/)\
  oxlint rule set enforcing Effect coding conventions and safety checks.
- [**effect-app/libs**](https://github.com/effect-app/libs) · `@effect-app/eslint-shared-config`\
  Shared flat ESLint configurations for Effect and Vue monorepos.
- [**ericclemmons/effect-ci**](https://github.com/ericclemmons/effect-ci) · `effect-ci` · [docs](https://effect-ci-docs.ericclemmons.workers.dev/)\
  Author portable CI pipelines and workflows using Effect.
- [**jagreehal/effect-analyzer**](https://github.com/jagreehal/effect-analyzer) · `effect-analyzer` · [docs](https://jagreehal.github.io/effect-analyzer/)\
  Static analysis tooling for inspecting Effect code structure and complexity.
- [**lloydrichards/stack-effect**](https://github.com/lloydrichards/stack-effect) · `@stack-effect/author` · [docs](https://stack-effect.lloydrichards.dev)\
  CLI scaffolder and catalog tooling for Effect applications with composable modules.
- [**mpsuesser/effect-oxlint**](https://github.com/mpsuesser/effect-oxlint) · `effect-oxlint`\
  Author custom oxlint rules using Effect v4.
- [**mpsuesser/enfect**](https://github.com/mpsuesser/enfect) · `@enfect/oxlint`\
  Oxlint plugin and coding-agent rules enforcing Effect-first development conventions.
- [**nikelborm/effect-garden**](https://github.com/nikelborm/effect-garden) · `oxlint-plugin-effect-imports` · [docs](https://effect.website)\
  oxlint plugin enforcing clean Effect import conventions.
- [**savvy-web/systems**](https://github.com/savvy-web/systems) · `@savvy-web/silk-effects`, `@savvy-web/github-action-builder`\
  Shared Effect utilities and GitHub Action builder tooling for Silk Suite repositories.
- [**stickerdaniel/saas-starter**](https://github.com/stickerdaniel/saas-starter) · `eslint-plugin-saas-starter` · [docs](https://saas.daniel.sticker.name)\
  ESLint plugin with rules for Effect, Svelte 5 runes, SvelteKit SSR, and Playwright.
- [**systemfsoftware/systemfsoftware**](https://github.com/systemfsoftware/systemfsoftware) · `@systemfsoftware/effect-cell-types` +32 more\
  Type-level workflow contracts, Oxlint rules, and boundary-test helpers for enforcing a five-phase cell architecture in Effect.
- [**Tradedal/biome-effect-linting-rules**](https://github.com/Tradedal/biome-effect-linting-rules) · `linteffect`\
  Biome Grit lint rules enforcing pure, declarative Effect TypeScript composition.

## Framework Integrations

- [**artisanstreet/svelte-effect-runtime**](https://github.com/artisanstreet/svelte-effect-runtime) · `svelte-effect-runtime` · [docs](https://barekey.dev/docs/ser)\
  Effect managed runtime integration for Svelte applications.
- [**craft-ts/craft-ts**](https://github.com/craft-ts/craft-ts) · `@craft-ts/i18n-effect`, `@craft-ts/effect` +1 more · [docs](https://craft-ts.github.io/craft/)\
  Angular state management library with Effect, Stream, and i18n integrations.
- [**get-brickkit/brick**](https://github.com/get-brickkit/brick) · `@brickkit/core` · [docs](https://brickkit.dev)\
  Full-stack backend framework on Bun and Effect with validated actions, CRUD, and events.
- [**justinwaite/react-router-effect**](https://github.com/justinwaite/react-router-effect) · `react-router-effect`\
  Effect v4 bindings for React Router framework-mode loaders, actions, and typed redirects.
- [**nounder/effect-start**](https://github.com/nounder/effect-start) · `effect-start`\
  Declarative full-stack web application framework built on Effect.
- [**PatrickOgilvie/popcomputer-web**](https://github.com/PatrickOgilvie/popcomputer-web) · `@popcomputer/web` · [docs](https://web.popcomputer.com)\
  Batteries-included full-stack Effect framework for Cloudflare Workers.
- [**rjdellecese/confect**](https://github.com/rjdellecese/confect) · `@confect/core`, `@confect/cli`, `@confect/react` +5 more · [docs](https://confect.dev)\
  Effect bindings for Convex: Effect schemas for database and function validators, typed errors, middleware, and HTTP APIs.
- [**ShivaeDev/platform**](https://github.com/ShivaeDev/platform) · `@shivaedev/platform`, `@shivaedev/admin`, `@shivaedev/http` +34 more\
  Shared Effect packages for SQL, HTTP, RPC, identity, jobs, MCP and React, built as one application stack; APIs may change before 1.0.
- [**thomasfosterau/effect-svelte**](https://github.com/thomasfosterau/effect-svelte) · `@thomasfosterau/effect-svelte` +1 more\
  Svelte and SvelteKit integration bindings for Effect.

## HTTP, RPC & APIs

- [**gjermundgaraba/effect-actions**](https://github.com/gjermundgaraba/effect-actions) · `@gjermundgaraba/effect-actions` +1 more\
  Define Effect actions once and expose them over HTTP, MCP, AI toolkits, and CLIs.
- [**jambudipa/spider**](https://github.com/jambudipa/spider) · `@jambudipa/spider`\
  Resumable web scraping framework with middleware support built on Effect.
- [**middleapi/orpc**](https://github.com/middleapi/orpc) · `@orpc/effect` · [docs](https://orpc.dev)\
  Official Effect integration for oRPC end-to-end typesafe APIs.
- [**modevol-com/gqloom**](https://github.com/modevol-com/gqloom) · `@gqloom/effect` · [docs](https://gqloom.dev/)\
  Build type-safe GraphQL schemas and resolvers directly from Effect Schema.
- [**monarcode/effetch**](https://github.com/monarcode/effetch) · `@monarcode/effetch` · [docs](https://effetch.monarcode.dev)\
  Schema-driven HTTP client helpers built on Effect v4 HttpClient.
- [**monarcode/effetch-query**](https://github.com/monarcode/effetch-query) · `@monarcode/effetch-query` · [docs](https://effetch-query.monarcode.dev)\
  Effect v4 queries and mutations inspired by TanStack Query with caching and invalidation.
- [**thomasfosterau/effect-jsonapi**](https://github.com/thomasfosterau/effect-jsonapi) · `@thomasfosterau/effect-jsonapi`\
  Build specification-compliant JSON:API servers and responses in Effect.
- [**utopyin/effect-orpc**](https://github.com/utopyin/effect-orpc) · `effect-orpc`\
  Effect integration utilities for oRPC procedures and clients.

## Messaging & Workflows

- [**cevr/effect-encore**](https://github.com/cevr/effect-encore) · `effect-encore`\
  Declarative actors and durable workflows built for @effect/cluster.
- [**CodeForBreakfast/eventsourcing**](https://github.com/CodeForBreakfast/eventsourcing) · `@codeforbreakfast/eslint-effect` +18 more\
  Event sourcing stores (incl. Postgres) and ESLint rules built on Effect.
- [**erikshestopal/effect-inngest**](https://github.com/erikshestopal/effect-inngest) · `effect-inngest`\
  Build durable, type-safe background workflows with Effect and Inngest.
- [**gingerhendrix/streamsy**](https://github.com/gingerhendrix/streamsy) · `@streamsy/core`, `@streamsy/projection` · [docs](https://streamsy.dev)\
  Effect-first Durable Streams protocol, storage contracts, and projections toolkit.
- [**golemcloud/golem**](https://github.com/golemcloud/golem) · `@golemcloud/effect-golem` · [docs](https://learn.golem.cloud/)\
  Durable WASM execution runtime for Effect v4 agents with sagas, snapshots, RPC, and storage.
- [**rivet-dev/rivet**](https://github.com/rivet-dev/rivet) · `@rivetkit/effect` · [docs](https://www.rivet.dev)\
  Effect bindings for Rivet, a high-density orchestrator for stateful and agentic workloads.
- [**smithersai/smithers**](https://github.com/smithersai/smithers) · `@smthrs/flows`, `@smthrs/crypto`, `@smthrs/keys` +35 more · [docs](https://smithers.sh)\
  Durable TypeScript workflows with incremental build-style caching for coding agents.
- [**spiko-tech/effect-messaging**](https://github.com/spiko-tech/effect-messaging) · `@effect-messaging/amqp` +2 more · [docs](https://spiko-tech.github.io/effect-messaging/)\
  Message broker toolkit for Effect supporting AMQP/RabbitMQ and NATS.
- [**TeamSpringbird/effect-temporal**](https://github.com/TeamSpringbird/effect-temporal) · `@springbird/effect-temporal` · [docs](https://www.effect-temporal.com)\
  Run effect/workflow programs, activities, schedules, and sagas on Temporal.
- [**TeamWarp/effect-mq**](https://github.com/TeamWarp/effect-mq) · `effect-mq` · [docs](https://www.effect-mq.com)\
  Effect-native background jobs with schema-first queues, workers, Redis, and Postgres stores.

## Observability

- [**cevr/effect-wide-event**](https://github.com/cevr/effect-wide-event) · `effect-wide-event`\
  Structured wide-event logging per request for Effect applications.
- [**evloghq/evlog**](https://github.com/evloghq/evlog) · `evlog` · [docs](https://evlog.dev)\
  TypeScript structured logger and wide-event drain pipeline with optional Effect integration.
- [**getsentry/sentry-javascript**](https://github.com/getsentry/sentry-javascript) · `@sentry/effect` · [docs](https://sentry.io)\
  Official Sentry error tracking and tracing integration for Effect.
- [**jagreehal/autotel**](https://github.com/jagreehal/autotel) · `autotel-effect` · [docs](https://jagreehal.github.io/autotel/)\
  Zero-boilerplate OpenTelemetry instrumentation integration for Effect.
- [**MapleTechLabs/maple**](https://github.com/MapleTechLabs/maple) · `@maple-dev/effect-sdk`, `@maple-dev/alchemy` · [docs](https://maple.dev/docs/sdks/effect)\
  Effect SDK and Alchemy bindings for the Maple OpenTelemetry observability platform.
- [**third774/cloudflare-effect-tracer**](https://github.com/third774/cloudflare-effect-tracer) · `cloudflare-effect-tracer`\
  Export Effect OpenTelemetry traces to Cloudflare Workers Observability dashboards.

## OpenAPI & Codegen

- [**Hebilicious/acidcat**](https://github.com/Hebilicious/acidcat) · `@acid-cat/core-effect` · [docs](https://acidcat.hebilicious.workers.dev/)\
  Language-neutral application capability catalog and Effect runtime bindings.
- [**MatejBransky/utilize-schema**](https://github.com/MatejBransky/utilize-schema) · `@utilize/effect` · [docs](https://matejbransky.github.io/utilize-schema/)\
  Generate type-safe Effect Schema codecs and TypeScript types from JSON Schema.
- [**orval-labs/orval**](https://github.com/orval-labs/orval) · `@orval/effect` · [docs](https://orval.dev/docs/guides/effect)\
  Generate type-safe Effect HTTP clients from OpenAPI v3 and Swagger v2 specifications.

## Schema & Utilities

- [**btravstack/unthrown**](https://github.com/btravstack/unthrown) · `@unthrown/effect` · [docs](https://btravstack.github.io/unthrown/)\
  Effect interop bridge for Unthrown typed errors-as-values and Exit/Result channels.
- [**complexdatacollective/network-canvas-monorepo**](https://github.com/complexdatacollective/network-canvas-monorepo) · `@codaco/network-exporters`\
  Effect data pipeline for exporting Network Canvas interview graphs to CSV and GraphML.
- [**just-be-dev/effect-typed-id**](https://github.com/just-be-dev/effect-typed-id) · `@just-be/effect-typed-id`\
  Effect TypeScript implementation of the TypeID specification.
- [**parischap/effect-libs**](https://github.com/parischap/effect-libs) · `@parischap/pretty-print`, `@parischap/effect-lib` +2 more\
  Effect utilities for pretty-printing, ANSI styling, date/number parsing, and conversions.
- [**rjdellecese/effect-units**](https://github.com/rjdellecese/effect-units) · `effect-units`\
  Type-safe physical quantities and unit conversions for Effect.
- [**spencerbeggs/effected**](https://github.com/spencerbeggs/effected) · `@effected/glob`, `@effected/config-file` +47 more\
  Practical Effect utilities for globs, workspaces, config files, and runtime plumbing.
- [**thomasfosterau/effect-parse**](https://github.com/thomasfosterau/effect-parse) · `@thomasfosterau/effect-parse` · [docs](https://thomasfosterau.github.io/effect-parse/)\
  Nom/Winnow-inspired parser combinators for text, bytes, bits, and streams with Effect Schema.

## SDKs & API Clients

- [**forcedotcom/salesforcedx-vscode**](https://github.com/forcedotcom/salesforcedx-vscode) · `@salesforce/octokit-effect` · [docs](https://developer.salesforce.com/tools/vscode)\
  Effect service wrapper over Octokit for GitHub REST and GraphQL APIs.
- [**fwal/effect-firebase**](https://github.com/fwal/effect-firebase) · `@effect-firebase/admin`, `@effect-firebase/mock` +2 more\
  Firebase client, Admin SDK, mock, and Cloud Functions adapters for Effect.
- [**gjermundgaraba/clankerbox**](https://github.com/gjermundgaraba/clankerbox) · `@gjermundgaraba/clankerbox-sdk`\
  Effect API contract and SDK client for forkable, checkpointed coding VMs.
- [**grom-dev/effect-tg**](https://github.com/grom-dev/effect-tg) · `@grom.js/effect-tg`\
  Effectful TypeScript library for building Telegram bots.
- [**NeonTechSpace/Fluxerly.js**](https://github.com/NeonTechSpace/Fluxerly.js) · `@neontechspace/fluxerly` · [docs](https://fluxerly.neontechspace.com/)\
  Effect-based TypeScript SDK for building Fluxer bots.
- [**pc-style/x-md**](https://github.com/pc-style/x-md) · `mdfromx` · [docs](https://mdfromx.com/docs/sdk)\
  Typed Effect client for fetching public X posts, profiles, and search as Markdown or JSON.
- [**putdotio/putio-sdk-typescript**](https://github.com/putdotio/putio-sdk-typescript) · `@putdotio/sdk` · [docs](https://devs.put.io)\
  Official TypeScript SDK for the put.io API built with Effect.
- [**soulfiremc-com/SoulFire**](https://github.com/soulfiremc-com/SoulFire) · `@soulfiremc/beat-game` · [docs](https://soulfiremc.com/docs/sdk/automation)\
  Effect-first Minecraft gameplay automation runner for the official SoulFire SDK.
- [**thomasfosterau/effect-wikimedia**](https://github.com/thomasfosterau/effect-wikimedia) · `@thomasfosterau/effect-wikimedia` · [docs](https://thomasfosterau.github.io/effect-wikimedia/)\
  Typed Effect clients for Wikipedia, Wikidata, Wikimedia Commons, WDQS, and wikitext.
- [**tim-smart/dfx**](https://github.com/tim-smart/dfx) · `dfx`\
  Type-safe Discord API and gateway library built on Effect.
- [**timmo001/system-bridge**](https://github.com/timmo001/system-bridge) · `@timmo001/effect-system-bridge` · [docs](https://system-bridge.timmo.dev)\
  Effect client library for interacting with System Bridge host telemetry and controls.
- [**tobimori/effect-attio**](https://github.com/tobimori/effect-attio) · `effect-attio`\
  Schema-driven, strongly typed Effect SDK for the Attio CRM REST API.

## State & UI

- [**cevr/effect-machine**](https://github.com/cevr/effect-machine) · `effect-machine`\
  Schema-first finite state machines for Effect.
- [**djobbo/arona**](https://github.com/djobbo/arona) · `@arona/core` · [docs](https://djobbo.github.io/arona/)\
  Custom Effect UI renderer and core framework for interactive Discord and Slack bots.
- [**doeixd/foldkit-plus**](https://github.com/doeixd/foldkit-plus) · `foldkit-primitives`, `foldkit-durable` +36 more · [docs](https://foldkit-plus.pages.dev/primitives)\
  Extensions and Elm-architecture primitives for Foldkit apps, sync, and WebMCP.
- [**falkara/workspace**](https://github.com/falkara/workspace) · `@falkara/presentation`\
  Effect-based interface design token library for WCAG color contrast and fluid typography.
- [**foldkit/foldkit**](https://github.com/foldkit/foldkit) · `foldkit` · [docs](https://foldkit.dev)\
  Elm-inspired TypeScript frontend framework built natively on Effect.
- [**frondruntime/frond**](https://github.com/frondruntime/frond) · `@frondruntime/core`, `@frondruntime/react` +1 more · [docs](https://frondruntime.dev)\
  Effect-powered frontend runtime with MobX-facing node state, React bindings, and devtools.
- [**GriddleGriddle/Griddle**](https://github.com/GriddleGriddle/Griddle) · `griddle-effect`\
  Headless Effect UI grid core and plugin architecture for data tables.
- [**humanlayer/effect-machine**](https://github.com/humanlayer/effect-machine) · `@humanlayer/effect-machine`\
  Schema-first finite state machines for Effect.
- [**ilhajs/ilha**](https://github.com/ilhajs/ilha) · `ilha`, `@ilha/ui-sdk`, `@ilha/model` · [docs](https://ilha.build/)\
  Lightweight generator-first islands web UI library and SDK powered by Effect.
- [**jarrednorrisdev/effect-atom-svelte**](https://github.com/jarrednorrisdev/effect-atom-svelte) · `effect-atom-svelte` +1 more · [docs](https://atom.jarrednorris.dev)\
  Svelte 5 reactive bindings and devtools for Effect Atom with async SSR and hydration.
- [**jpowersdev/effect-ui-qt**](https://github.com/jpowersdev/effect-ui-qt) · `@jpowersdev/effect-ui-qt` · [docs](https://jpowersdev.github.io/effect-ui-qt/)\
  Qt 6 desktop host for Effect UI built on NodeGui, with widgets, menus, dialogs, tray icons and widget-level tests.
- [**lucas-barake/effect-form**](https://github.com/lucas-barake/effect-form) · `@lucas-barake/effect-form` +2 more\
  Type-safe forms built with Effect Schema for React and Solid.
- [**nstudio/ns-effect-ui**](https://github.com/nstudio/ns-effect-ui) · `@nstudio/nativescript-effect-ui`\
  NativeScript hosts and platform services for @effect/ui across iOS, Android, macOS, Windows, and Linux.
- [**octanejs/octane**](https://github.com/octanejs/octane) · `@octanejs/effect-atom` · [docs](https://octanejs.dev)\
  Effect Atom reactive state bindings for the Octane compiled UI framework.
- [**pkishorez/monorepo**](https://github.com/pkishorez/monorepo) · `use-effect-ts`, `@kestack/effect-tracer`, `@kestack/kabuki` +5 more\
  React hooks for running Effect with TanStack Query, plus tracer, RPC, and WebRTC utilities.
- [**savkelita/tea-effect**](https://github.com/savkelita/tea-effect) · `tea-effect` · [docs](https://savkelita.github.io/tea-effect/)\
  The Elm Architecture (TEA) implementation for TypeScript powered by Effect.
- [**simshanith/lit-ui-router**](https://github.com/simshanith/lit-ui-router) · `lit-ui-router-effect`, `ui-router-effect` · [docs](https://lit-ui-router.dev/packages/lit-ui-router-effect)\
  Effect SubscriptionRef bindings and Lit ReactiveControllers for UI-Router.
- [**statelyai/xstate**](https://github.com/statelyai/xstate) · `@xstate/effect` · [docs](https://stately.ai/docs)\
  Official Effect integration for XState state machines, statecharts, and actors.
- [**stefvw93/weft**](https://github.com/stefvw93/weft) · `@weftui/core`, `@weftui/dom`, `@weftui/router` · [docs](https://weftui.dev)\
  Reactive DOM library treating every UI node as an Effect, with SSR, hydration, and universal routing.
- [**tanvesh01/effect-swiftui**](https://github.com/tanvesh01/effect-swiftui) · `effect-swiftui` · [docs](https://tanvesh01.github.io/effect-swiftui/)\
  Render Effect UI components natively in macOS and iOS SwiftUI apps.
- [**thomasfosterau/legation**](https://github.com/thomasfosterau/legation) · `@thomasfosterau/legation-jsonapi` +6 more · [docs](https://thomasfosterau.github.io/legation/)\
  Experimental Effect sync engine: server-authoritative mutation rebase, live collection queries, and offline-first clients.
- [**typeonce-dev/effect-machine**](https://github.com/typeonce-dev/effect-machine) · `@typeonce/effect-machine` +3 more · [docs](https://effect-machine.typeonce.dev)\
  Schema-first state machines, statecharts, React bindings, and devtools for Effect.
- [**ueberBrot/effect-api-query**](https://github.com/ueberBrot/effect-api-query) · `@ueberbrot/effect-api-query` · [docs](https://ueberbrot.github.io/effect-api-query/)\
  Type-safe TanStack Query hooks derived from Effect RPC and HTTP API contracts.
- [**voidhashcom/effect-query**](https://github.com/voidhashcom/effect-query) · `effect-query`\
  Effect adapter for TanStack Query across React, Vue, Solid, and Svelte.
- [**wardiclabs/wardic**](https://github.com/wardiclabs/wardic) · `@wardic/core`, `@wardic/dom`, `@wardic/test` +3 more · [docs](https://wardic.dev)\
  Animation engine with a Motion-compatible API built on Effect for DOM, Foldkit, and Three.

## Testing & Browser Automation

- [**Jobflow-io/effect-playwright**](https://github.com/Jobflow-io/effect-playwright) · `effect-playwright` · [docs](https://jobflow-io.github.io/effect-playwright/)\
  Playwright browser automation wrapper for Effect.
- [**leonitousconforti/efffrida**](https://github.com/leonitousconforti/efffrida) · `@efffrida/vitest-pool`, `@efffrida/rpc` +5 more\
  Effect compatibility layers (Vitest pool, SQL, RPC) for Frida instrumentation.
- [**middle-ages/effect-ts-laws**](https://github.com/middle-ages/effect-ts-laws) · `effect-ts-laws` · [docs](https://middle-ages.github.io/effect-ts-laws-docs/catalog-of-laws.html)\
  Property-based law testing for Effect typeclasses and Schema using fast-check, with a Vitest integration.
- [**systemfsoftware/stryker-js-effect**](https://github.com/systemfsoftware/stryker-js-effect) · `@systemfsoftware/stryker-js-plugin-interface` · [docs](https://systemfsoftware.com)\
  Effect 4 mutation testing framework and RPC plugin boundary for Vitest and V8.
- [**tatemz/effect-bdd**](https://github.com/tatemz/effect-bdd) · `effect-bdd`\
  Effect-native BDD test runner for Gherkin feature files.
- [**usestrider/strider**](https://github.com/usestrider/strider) · `@usestrider/browser`, `@usestrider/vitest` · [docs](https://usestrider.dev)\
  Browser automation for Effect driving Chromium, Firefox, and WebKit for scripts, tests, and agents.

## Web3 & Blockchain

- [**PaulRBerg/prb-effect**](https://github.com/PaulRBerg/prb-effect) · `@prb/effect-evm`, `@prb/effect-next` +3 more\
  Effect monorepo providing EVM, Safe smart account, and Next.js utilities.

## Other

- [**astro-ascendant/ascendant-ts**](https://github.com/astro-ascendant/ascendant-ts) · `astro-ascendant` · [docs](https://astro-ascendant.vercel.app)\
  Effect-native TypeScript library for sidereal astrology and ephemeris calculations.
- [**denny-il/ffmpegu**](https://github.com/denny-il/ffmpegu) · `ffmpegu`\
  Effect-native FFmpeg and FFprobe services with typed, composable command builders.
- [**fedeya/corte**](https://github.com/fedeya/corte) · `corte-video` · [docs](https://corte.fedeya.sh)\
  Programmable video, 3D, audio, and motion-graphics studio in TypeScript built with Effect.
- [**fiws/effect-libreoffice**](https://github.com/fiws/effect-libreoffice) · `effect-libreoffice` · [docs](https://fiws.github.io/effect-libreoffice/)\
  Document format conversion wrapper around LibreOffice for Effect.
- [**scenesystems/theoria**](https://github.com/scenesystems/theoria) · `@scenesystems/digest` +9 more · [docs](https://theoria.scenesystems.io)\
  Effect libraries for numerics, black-box optimization, language-model programs, inference routing, text layout, and cryptography.

---

_Effect Universe is an independent community project and is not affiliated with or endorsed by Effectful Technologies._
