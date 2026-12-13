import { Schema } from "effect";

export const TopicSchema = Schema.Literals([
  "ai-agents-mcp",
  "auth",
  "blockchain",
  "cli-terminal",
  "cloud-infra",
  "database-storage",
  "dev-tooling",
  "framework-integration",
  "http-rpc-api",
  "messaging-workflows",
  "observability",
  "openapi-codegen",
  "schema-data-utils",
  "sdk-api-client",
  "state-and-ui",
  "testing",
  "other",
]);
export type Topic = typeof TopicSchema.Type;

export const TOPIC_LABELS: Readonly<Record<Topic, string>> = {
  "ai-agents-mcp": "AI, Agents & MCP",
  auth: "Authentication",
  blockchain: "Web3 & Blockchain",
  "cli-terminal": "CLI & Terminal",
  "cloud-infra": "Cloud & Infrastructure",
  "database-storage": "Databases & Storage",
  "dev-tooling": "Dev Tooling",
  "framework-integration": "Framework Integrations",
  "http-rpc-api": "HTTP, RPC & APIs",
  "messaging-workflows": "Messaging & Workflows",
  observability: "Observability",
  "openapi-codegen": "OpenAPI & Codegen",
  "schema-data-utils": "Schema & Utilities",
  "sdk-api-client": "SDKs & API Clients",
  "state-and-ui": "State & UI",
  testing: "Testing & Browser Automation",
  other: "Other",
};

export const EffectTargetSchema = Schema.Literals([
  "v4",
  "v4-beta",
  "v3+v4",
  "v3",
  "v2",
  "unknown",
]);
export type EffectTarget = typeof EffectTargetSchema.Type;

export const HealthStatusSchema = Schema.Literals([
  "active",
  "stale",
  "abandoned",
  "deprecated",
]);
export type HealthStatus = typeof HealthStatusSchema.Type;

export const EffectDepKindSchema = Schema.Literals([
  "peer",
  "peer_optional",
  "dependency",
  "scoped_effect_peer_only",
  "scoped_effect_dep_only",
  "none",
]);
export type EffectDepKind = typeof EffectDepKindSchema.Type;

export const PackageRoleSchema = Schema.Literals([
  "built_for_effect",
  "effect_tooling",
  "built_with_effect",
  "official_core",
  "noise",
]);
export type PackageRole = typeof PackageRoleSchema.Type;

export const SeedsFileSchema = Schema.Struct({
  $comment: Schema.optional(Schema.String),
  packages: Schema.Array(Schema.String),
  topicOverrides: Schema.optional(Schema.Record(Schema.String, TopicSchema)),
});
export type SeedsFile = typeof SeedsFileSchema.Type;

export const RepoClassificationResultSchema = Schema.Struct({
  topic: TopicSchema.annotate({
    description:
      "The single best topic bucket for this repository from the fixed Effect ecosystem taxonomy.",
  }),
  summary: Schema.String.annotate({
    description:
      "One crisp, factual sentence (max 130 characters) describing what this repository provides for Effect users. No marketing fluff, no leading repo name.",
  }),
});
export type RepoClassificationResult = typeof RepoClassificationResultSchema.Type;

export const TopicCacheEntrySchema = Schema.Struct({
  topic: TopicSchema,
  summary: Schema.String,
  contentHash: Schema.String,
  source: Schema.Literals(["effect-ai", "manual-override", "heuristic", "curated-seed"]),
  model: Schema.optional(Schema.String),
  classifiedAt: Schema.String,
});
export type TopicCacheEntry = typeof TopicCacheEntrySchema.Type;

export const TopicsCacheSchema = Schema.Record(Schema.String, TopicCacheEntrySchema);
export type TopicsCache = typeof TopicsCacheSchema.Type;

export const GitHubRepoMetricsSchema = Schema.Struct({
  repo: Schema.String,
  description: Schema.NullOr(Schema.String),
  archived: Schema.Boolean,
  stars: Schema.Number,
  forks: Schema.Number,
  homepageUrl: Schema.NullOr(Schema.String),
  pushedAt: Schema.String,
  daysSincePush: Schema.Number,
  createdAt: Schema.optional(Schema.String),
  repoAgeDays: Schema.optional(Schema.Number),
  commitsLast90d: Schema.optional(Schema.Number),
  activeWeeksLast90d: Schema.optional(Schema.Number),
  externalPrContributors: Schema.optional(Schema.Number),
  externalIssueAuthors: Schema.optional(Schema.Number),
});
export type GitHubRepoMetrics = typeof GitHubRepoMetricsSchema.Type;

export const IndexedPackageSchema = Schema.Struct({
  name: Schema.String,
  latestVersion: Schema.String,
  description: Schema.String,
  keywords: Schema.Array(Schema.String),
  latestPublishedAt: Schema.String,
  createdAt: Schema.String,
  ageDays: Schema.Number,
  daysSincePublish: Schema.Number,
  versionCount: Schema.Number,
  role: PackageRoleSchema,
  effectDepKind: EffectDepKindSchema,
  effectRange: Schema.NullOr(Schema.String),
  effectTarget: EffectTargetSchema,
  satisfiesLatestV4: Schema.Boolean,
  satisfiesLatestV3: Schema.Boolean,
  effectMinorsBehindV4: Schema.Number,
  health: HealthStatusSchema,
  healthReasons: Schema.Array(Schema.String),
  npmDeprecated: Schema.Boolean,
  hasProvenance: Schema.NullOr(Schema.Boolean),
  weeklyDownloads: Schema.NullOr(Schema.Number),
  releaseWeeksLast90d: Schema.NullOr(Schema.Number),
  totalReleaseWeeks: Schema.NullOr(Schema.Number),
  releaseMonthsLast180d: Schema.NullOr(Schema.Number),
  totalReleaseMonths: Schema.NullOr(Schema.Number),
  survivedV4Migration: Schema.Boolean,
  ecosystemDependents: Schema.Number,
  repoOwnershipMismatch: Schema.Boolean,
  homepage: Schema.NullOr(Schema.String),
  repositoryUrl: Schema.NullOr(Schema.String),
  license: Schema.NullOr(Schema.String),
  authorKey: Schema.String,
  github: Schema.NullOr(GitHubRepoMetricsSchema),
});
export type IndexedPackage = typeof IndexedPackageSchema.Type;

export const IndexDocumentSchema = Schema.Struct({
  generatedAt: Schema.String,
  effectContext: Schema.Struct({
    latestV4: Schema.String,
    latestV3: Schema.String,
    v4GaDate: Schema.String,
  }),
  packages: Schema.Array(IndexedPackageSchema),
});
export type IndexDocument = typeof IndexDocumentSchema.Type;

export interface ScoredRepository {
  readonly repoKey: string;
  readonly repoFull: string;
  readonly url: string;
  readonly docsUrl: string | null;
  readonly githubDescription: string;
  readonly flagship: IndexedPackage;
  readonly packages: ReadonlyArray<IndexedPackage>;
  readonly score: number;
  readonly target: EffectTarget;
  readonly health: HealthStatus;
  readonly stars: number;
  readonly downloads: number | null;
}
