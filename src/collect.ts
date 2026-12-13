import { execSync } from "node:child_process";
import { Console, Duration, Effect, Option } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import semver from "semver";
import {
  type EffectDepKind,
  type EffectTarget,
  type GitHubRepoMetrics,
  type HealthStatus,
  type IndexDocument,
  type IndexedPackage,
  type PackageRole,
} from "./schema.ts";

const MS_PER_DAY = 86_400_000;
const MS_PER_WEEK = 7 * MS_PER_DAY;

const KNOWN_BOT_LOGIN_RE =
  /(?:\[bot\]|-bot|_bot|^dependabot|^renovate|^github-actions|^changeset-bot|^changesets|^codecov|^snyk-bot|^allcontributors|^greenkeeper|^mergify|^coderabbit|^copilot|^devin-ai|^claude|^cursor-bot|^vercel|^netlify|^imgbot|^pre-commit-ci|^semantic-release-bot|^release-please)/i;

const INTERNAL_ASSOCIATIONS = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

interface EffectTimeline {
  readonly latestV4: string;
  readonly latestV3: string;
  readonly v4GaDate: string;
  readonly v4BetaStartDate: string;
  readonly v3GaDate: string;
  readonly v4Minors: ReadonlyArray<{ readonly minor: string; readonly date: string }>;
}

function daysBetween(isoDate: string, nowMs: number): number {
  const t = Date.parse(isoDate);
  if (!Number.isFinite(t)) return 9999;
  return Math.max(0, Math.floor((nowMs - t) / MS_PER_DAY));
}

function extractGithubRepo(
  repository: unknown,
  homepage: string | null
): string | null {
  const candidates: string[] = [];
  if (typeof repository === "string") candidates.push(repository);
  else if (repository && typeof repository === "object" && "url" in repository) {
    const url = (repository as { url?: unknown }).url;
    if (typeof url === "string") candidates.push(url);
  }
  if (homepage) candidates.push(homepage);

  for (const raw of candidates) {
    const m = raw.match(
      /github\.com[:/]([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:[/?#]|$)/i
    );
    if (m?.[1] && m[2]) {
      const owner = m[1];
      const repo = m[2].replace(/\.git$/i, "");
      if (owner.toLowerCase() === "effect-ts") continue;
      return `${owner}/${repo}`;
    }
  }
  return null;
}

type FetchResult =
  | { readonly ok: true; readonly data: unknown }
  | { readonly ok: false; readonly status: number };

const fetchJsonWithRetry = (
  url: string,
  headers?: Record<string, string>,
  timeoutMs = 12_000,
  maxRetries = 2
): Effect.Effect<FetchResult, never, HttpClient.HttpClient> =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      let req = HttpClientRequest.get(url);
      if (headers) {
        for (const [k, v] of Object.entries(headers)) {
          req = HttpClientRequest.setHeader(req, k, v);
        }
      }
      const res = yield* client
        .execute(req)
        .pipe(
          Effect.timeoutOption(Duration.millis(timeoutMs)),
          Effect.orElseSucceed(() => Option.none())
        );
      if (Option.isNone(res)) {
        if (attempt < maxRetries) {
          yield* Effect.sleep(Duration.millis(400 * (attempt + 1)));
          continue;
        }
        return { ok: false, status: 0 } as const;
      }
      const status = res.value.status;
      if (status === 429 || (status >= 500 && status < 600)) {
        if (attempt < maxRetries) {
          const retryAfter = Number(res.value.headers["retry-after"] ?? "");
          const waitMs =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(10_000, retryAfter * 1000)
              : 1_200 * (attempt + 1);
          yield* Effect.sleep(Duration.millis(waitMs));
          continue;
        }
        return { ok: false, status } as const;
      }
      if (status < 200 || status >= 300) {
        return { ok: false, status } as const;
      }
      const data = yield* res.value.json.pipe(Effect.orElseSucceed(() => null));
      return data !== null
        ? ({ ok: true, data } as const)
        : ({ ok: false, status } as const);
    }
    return { ok: false, status: 0 } as const;
  });

const fetchJsonOrNull = (
  url: string,
  headers?: Record<string, string>,
  timeoutMs = 12_000
) =>
  fetchJsonWithRetry(url, headers, timeoutMs).pipe(
    Effect.map((r) => (r.ok ? r.data : null))
  );

/**
 * Fetch the live `effect` release timeline directly from the npm registry.
 */
export const fetchEffectTimeline = Effect.gen(function* () {
  const doc = (yield* fetchJsonOrNull("https://registry.npmjs.org/effect", undefined, 20_000)) as
    | Record<string, any>
    | null;
  if (!doc) {
    return {
      latestV4: "4.2.1",
      latestV3: "3.22.6",
      v4GaDate: "2026-10-01T00:00:00.000Z",
      v4BetaStartDate: "2026-02-18T00:00:00.000Z",
      v3GaDate: "2024-04-16T00:00:00.000Z",
      v4Minors: [{ minor: "4.0", date: "2026-10-01T00:00:00.000Z" }],
    } satisfies EffectTimeline;
  }

  const distTags: Record<string, string> = doc["dist-tags"] ?? {};
  const timeMap: Record<string, string> = doc.time ?? {};
  const latestV4 = distTags.latest ?? "4.0.0";
  const latestV3 = distTags.prev ?? "3.22.0";

  const v4MinorDates = new Map<string, string>();
  let v4GaDate = timeMap["4.0.0"] ?? "2026-10-01T00:00:00.000Z";
  let v4BetaStartDate = timeMap["4.0.0-beta.0"] ?? "2026-02-18T00:00:00.000Z";
  let v3GaDate = timeMap["3.0.0"] ?? "2024-04-16T00:00:00.000Z";

  for (const [ver, iso] of Object.entries(timeMap)) {
    const parsed = semver.parse(ver);
    if (!parsed || parsed.prerelease.length > 0) continue;
    if (parsed.major === 4) {
      const key = `${parsed.major}.${parsed.minor}`;
      const existing = v4MinorDates.get(key);
      if (!existing || iso < existing) v4MinorDates.set(key, iso);
    }
  }

  const v4Minors = [...v4MinorDates.entries()]
    .map(([minor, date]) => ({ minor, date }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    latestV4,
    latestV3,
    v4GaDate,
    v4BetaStartDate,
    v3GaDate,
    v4Minors,
  } satisfies EffectTimeline;
});

/**
 * Multi-channel npm + ecosyste.ms discovery, plus previously known package names
 * from `data/index.json` so packages don't vanish on npm search pagination jitter
 * (they still go through full re-evaluation, health checks, and the score cutoff).
 */
export const discoverPackageNames = (knownPackages: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const names = new Set<string>();
    for (const p of knownPackages) {
      const clean = p.trim();
      if (clean && clean !== "effect" && !clean.startsWith("@effect/")) {
        names.add(clean);
      }
    }

    const queries: ReadonlyArray<{ readonly query: string; readonly max: number }> = [
      { query: "keywords:effect-ts", max: 5000 },
      { query: "keywords:effect", max: 5000 },
      { query: "effect-ts", max: 500 },
      { query: "effect", max: 1000 },
    ];

    for (const { query, max } of queries) {
      for (let from = 0; from < max; from += 250) {
        const url = `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(query)}&size=250&from=${from}`;
        const data = (yield* fetchJsonOrNull(url)) as {
          objects?: Array<{ package?: { name?: string } }>;
        } | null;
        const objs = data?.objects ?? [];
        if (objs.length === 0) break;
        for (const o of objs) {
          const n = o.package?.name;
          if (n && n !== "effect" && !n.startsWith("@effect/")) {
            names.add(n);
          }
        }
        if (objs.length < 250) break;
      }
    }

    // Ecosyste.ms dependents of `effect` and `@effect/platform` (paginated)
    for (const targetPkg of ["effect", "@effect%2Fplatform"]) {
      for (let page = 1; page <= 5; page++) {
        const eco = (yield* fetchJsonOrNull(
          `https://packages.ecosyste.ms/api/v1/registries/npmjs.org/packages/${targetPkg}/dependent_packages?per_page=100&page=${page}`
        )) as Array<{ name?: string }> | null;
        if (!Array.isArray(eco) || eco.length === 0) break;
        for (const item of eco) {
          if (item.name && item.name !== "effect" && !item.name.startsWith("@effect/")) {
            names.add(item.name);
          }
        }
        if (eco.length < 100) break;
      }
    }

    yield* Console.log(
      `[discover] Found ${names.size} unique candidate packages (incl. ${knownPackages.length} previously known)`
    );
    return [...names];
  });

function classifyDepAndRole(doc: Record<string, any>): {
  readonly role: PackageRole;
  readonly effectDepKind: EffectDepKind;
  readonly effectRange: string | null;
} {
  const name = String(doc.name ?? "");
  if (name === "effect" || name.startsWith("@effect/")) {
    return { role: "official_core", effectDepKind: "none", effectRange: null };
  }

  const peers: Record<string, string> = doc.peerDependencies ?? {};
  const peerMeta: Record<string, { optional?: boolean }> = doc.peerDependenciesMeta ?? {};
  const deps: Record<string, string> = doc.dependencies ?? {};
  const optDeps: Record<string, string> = doc.optionalDependencies ?? {};
  const keywords: string[] = Array.isArray(doc.keywords)
    ? doc.keywords.map((k: unknown) => String(k).toLowerCase())
    : [];
  const desc = String(doc.description ?? "").toLowerCase();
  const hasBin = Boolean(doc.bin && (typeof doc.bin === "string" || Object.keys(doc.bin).length > 0));
  const hasEntry = Boolean(doc.exports || doc.main || doc.module);

  const scopedPeers = Object.entries(peers).filter(([k]) => k.startsWith("@effect/"));
  const scopedDeps = Object.entries(deps).filter(([k]) => k.startsWith("@effect/"));

  let effectDepKind: EffectDepKind = "none";
  let effectRange: string | null = null;

  if (typeof peers.effect === "string") {
    effectRange = peers.effect;
    effectDepKind = peerMeta.effect?.optional ? "peer_optional" : "peer";
  } else if (typeof deps.effect === "string") {
    effectRange = deps.effect;
    effectDepKind = "dependency";
  } else if (typeof optDeps.effect === "string") {
    effectRange = optDeps.effect;
    effectDepKind = "peer_optional";
  } else if (scopedPeers.length > 0) {
    effectDepKind = "scoped_effect_peer_only";
  } else if (scopedDeps.length > 0) {
    effectDepKind = "scoped_effect_dep_only";
  }

  const isTooling =
    /(?:eslint|oxlint|biome|ts-plugin|language-service|codemod|prisma-generator|openapi|vite-plugin).*effect|effect.*(?:eslint|oxlint|biome|linter|analyzer|codemod|generator|plugin)/i.test(
      `${name} ${desc}`
    );

  if (effectDepKind === "none") {
    if (isTooling && (keywords.includes("effect") || keywords.includes("effect-ts") || /\beffect\b/i.test(name))) {
      return { role: "effect_tooling", effectDepKind, effectRange };
    }
    return { role: "noise", effectDepKind, effectRange };
  }

  if (
    effectDepKind === "peer" ||
    effectDepKind === "peer_optional" ||
    effectDepKind === "scoped_effect_peer_only"
  ) {
    return { role: isTooling ? "effect_tooling" : "built_for_effect", effectDepKind, effectRange };
  }

  // dependencies.effect: distinguish libraries from CLI/end-user apps built with Effect
  const usesEffectCli = Boolean(deps["@effect/cli"]);
  const namesEffect =
    /\beffect\b|effect-|-effect/i.test(name) ||
    keywords.includes("effect-ts") ||
    /\bfor effect\b|\beffect-ts\b|\bwith effect\b/i.test(desc);

  if (usesEffectCli && hasBin && !hasEntry) {
    return { role: "built_with_effect", effectDepKind, effectRange };
  }
  if (isTooling) {
    return { role: "effect_tooling", effectDepKind, effectRange };
  }
  if (hasEntry && namesEffect) {
    return { role: "built_for_effect", effectDepKind, effectRange };
  }
  return { role: "built_with_effect", effectDepKind, effectRange };
}

function detectEffectTarget(
  effectRange: string | null,
  publishedAt: string,
  timeline: EffectTimeline
): {
  readonly target: EffectTarget;
  readonly satisfiesLatestV4: boolean;
  readonly satisfiesLatestV3: boolean;
  readonly minorsBehindV4: number;
} {
  if (!effectRange) {
    return {
      target: "unknown",
      satisfiesLatestV4: false,
      satisfiesLatestV3: false,
      minorsBehindV4: 0,
    };
  }

  const cleanRange = effectRange.trim();
  const valid = semver.validRange(cleanRange);
  if (!valid) {
    return {
      target: "unknown",
      satisfiesLatestV4: false,
      satisfiesLatestV3: false,
      minorsBehindV4: 0,
    };
  }

  const pubMs = Date.parse(publishedAt);
  const v4GaMs = Date.parse(timeline.v4GaDate);
  const v4BetaMs = Date.parse(timeline.v4BetaStartDate);
  const v3GaMs = Date.parse(timeline.v3GaDate);

  const satisfiesLatestV4 = semver.satisfies(timeline.latestV4, valid);
  const satisfiesLatestV3 = semver.satisfies(timeline.latestV3, valid);
  const hitsV4 = semver.intersects(valid, ">=4.0.0 <5.0.0-0");
  const hitsV4Beta =
    !hitsV4 &&
    semver.intersects(valid, ">=4.0.0-alpha.0 <4.0.0", { includePrerelease: true });
  const hitsV3 = semver.intersects(valid, ">=3.0.0 <4.0.0-0");
  const hitsV2 = semver.intersects(valid, ">=2.0.0 <3.0.0-0");

  let target: EffectTarget = "unknown";
  if (hitsV4 && hitsV3 && Number.isFinite(pubMs) && pubMs >= v4BetaMs) {
    target = "v3+v4";
  } else if (hitsV4 && (!Number.isFinite(pubMs) || pubMs >= v4BetaMs)) {
    target = "v4";
  } else if (hitsV4Beta) {
    target = "v4-beta";
  } else if (hitsV3 && (!Number.isFinite(pubMs) || pubMs >= v3GaMs - 60 * MS_PER_DAY)) {
    target = "v3";
  } else if (hitsV2) {
    target = "v2";
  } else if (hitsV4 && Number.isFinite(pubMs) && pubMs < v4GaMs) {
    target = "v3";
  }

  let minorsBehindV4 = 0;
  if (target === "v4" || target === "v3+v4") {
    if (!satisfiesLatestV4) {
      const latestParsed = semver.parse(timeline.latestV4);
      const maxMin = timeline.v4Minors.reduce((acc, m, i) => {
        const probe = `${m.minor}.0`;
        return semver.satisfies(probe, valid) ? i : acc;
      }, -1);
      minorsBehindV4 =
        maxMin >= 0
          ? Math.max(0, timeline.v4Minors.length - 1 - maxMin)
          : latestParsed?.minor ?? 1;
    }
  }

  return { target, satisfiesLatestV4, satisfiesLatestV3, minorsBehindV4 };
}

function classifyHealth(
  deprecated: boolean,
  target: EffectTarget,
  daysSincePublish: number,
  gh: GitHubRepoMetrics | null
): { readonly health: HealthStatus; readonly reasons: ReadonlyArray<string> } {
  const reasons: string[] = [];
  if (deprecated) {
    return { health: "deprecated", reasons: ["npm_deprecated"] };
  }
  if (gh?.archived) {
    return { health: "abandoned", reasons: ["github_archived"] };
  }
  if (target === "v2") {
    return { health: "abandoned", reasons: ["targets_eol_effect_v2"] };
  }

  const effectiveDays = gh ? Math.min(daysSincePublish, gh.daysSincePush) : daysSincePublish;

  if (target === "v4-beta") {
    if (effectiveDays > 180) {
      return { health: "abandoned", reasons: ["stuck_on_v4_beta_over_180d"] };
    }
    return { health: "stale", reasons: ["stuck_on_v4_beta"] };
  }

  if (effectiveDays <= 180) {
    reasons.push(`recent_activity_${effectiveDays}d`);
    return { health: "active", reasons };
  }
  if (effectiveDays <= 365) {
    reasons.push(`inactive_${effectiveDays}d`);
    return { health: "stale", reasons };
  }
  return { health: "abandoned", reasons: [`inactive_${effectiveDays}d`] };
}

function resolveGitHubToken(): string {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
  try {
    return execSync("gh auth token", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

/**
 * Full Effect-native collection pipeline:
 *   npm discovery + known packages -> /latest filter (with 404 beta-only fallback)
 *   -> full packument + cadence + provenance -> weekly downloads (with 429 retry + prior fallback)
 *   -> GitHub GraphQL (metadata, 90d commits, external human PR/issues)
 */
export const collectIndexDocument = (options: {
  readonly previousDoc?: IndexDocument | null;
}) =>
  Effect.gen(function* () {
    const nowMs = Date.now();
    const timeline = yield* fetchEffectTimeline;
    yield* Console.log(
      `[timeline] effect latest v4=${timeline.latestV4}, v3=${timeline.latestV3}`
    );

    const prevByName = new Map<string, IndexedPackage>(
      (options.previousDoc?.packages ?? []).map((p) => [p.name, p])
    );
    const candidates = yield* discoverPackageNames([...prevByName.keys()]);

    // Stage 1: fast /latest filter (with 404 fallback to abbreviated packument for beta-only packages)
    yield* Console.log(`[stage1] Checking /latest manifests for ${candidates.length} candidates...`);
    const matchedNames: string[] = [];
    yield* Effect.forEach(
      candidates,
      (name) =>
        Effect.gen(function* () {
          const res = yield* fetchJsonWithRetry(
            `https://registry.npmjs.org/${name}/latest`
          );
          let doc: Record<string, any> | null = res.ok
            ? (res.data as Record<string, any>)
            : null;
          if (!doc && !res.ok && res.status === 404) {
            const abbr = (yield* fetchJsonOrNull(`https://registry.npmjs.org/${name}`, {
              Accept: "application/vnd.npm.install-v1+json",
            })) as Record<string, any> | null;
            if (abbr) {
              const tags = abbr["dist-tags"] ?? {};
              const fallbackVer =
                tags.latest ?? tags.beta ?? tags.next ?? Object.keys(abbr.versions ?? {}).at(-1);
              if (fallbackVer && abbr.versions?.[fallbackVer]) {
                doc = abbr.versions[fallbackVer];
              }
            }
          }
          if (!doc) {
            // Preserve previously indexed package on transient 429/network failure
            if (!res.ok && res.status !== 404 && prevByName.has(name)) {
              matchedNames.push(name);
            }
            return;
          }
          const { role } = classifyDepAndRole(doc);
          if (role === "built_for_effect" || role === "effect_tooling") {
            matchedNames.push(name);
          }
        }),
      { concurrency: 14, discard: true }
    );
    yield* Console.log(`[stage1] Kept ${matchedNames.length} Effect libraries/tooling packages`);

    // Stage 2: polite full packument hydration (doc.time cadence + SLSA provenance + metadata)
    yield* Console.log(`[stage2] Hydrating full packuments for ${matchedNames.length} packages...`);
    const cutoff90d = nowMs - 90 * MS_PER_DAY;
    const cutoff180d = nowMs - 180 * MS_PER_DAY;
    const v4GaMs = Date.parse(timeline.v4GaDate);

    interface RawHydrated {
      readonly name: string;
      readonly latestVersion: string;
      readonly description: string;
      readonly keywords: ReadonlyArray<string>;
      readonly latestPublishedAt: string;
      readonly createdAt: string;
      readonly versionCount: number;
      readonly role: PackageRole;
      readonly effectDepKind: EffectDepKind;
      readonly effectRange: string | null;
      readonly npmDeprecated: boolean;
      readonly hasProvenance: boolean | null;
      readonly releaseWeeksLast90d: number;
      readonly totalReleaseWeeks: number;
      readonly releaseMonthsLast180d: number;
      readonly totalReleaseMonths: number;
      readonly homepage: string | null;
      readonly repositoryUrl: string | null;
      readonly githubRepo: string | null;
      readonly license: string | null;
      readonly npmCreator: string | null;
      readonly npmMaintainers: ReadonlyArray<string>;
      readonly allDepNames: ReadonlyArray<string>;
    }

    const hydrated: RawHydrated[] = [];
    yield* Effect.forEach(
      matchedNames,
      (name) =>
        Effect.gen(function* () {
          yield* Effect.sleep(Duration.millis(40));
          const doc = (yield* fetchJsonOrNull(
            `https://registry.npmjs.org/${name}`,
            undefined,
            15_000
          )) as Record<string, any> | null;
          if (!doc) return;

          const tags: Record<string, string> = doc["dist-tags"] ?? {};
          const latestVer =
            tags.latest ?? tags.beta ?? tags.next ?? Object.keys(doc.versions ?? {}).at(-1);
          if (!latestVer) return;
          const v = doc.versions?.[latestVer];
          if (!v) return;

          const { role, effectDepKind, effectRange } = classifyDepAndRole(v);
          if (role !== "built_for_effect" && role !== "effect_tooling") return;

          const times: Record<string, string> = doc.time ?? {};
          const allWeeks = new Set<number>();
          const weeks90 = new Set<number>();
          const allMonths = new Set<string>();
          const months180 = new Set<string>();
          const versionTimestamps: Array<{ ver: string; ts: number }> = [];

          for (const [k, iso] of Object.entries(times)) {
            if (k === "created" || k === "modified") continue;
            const ts = Date.parse(iso);
            if (!Number.isFinite(ts)) continue;
            versionTimestamps.push({ ver: k, ts });
            const wk = Math.floor(ts / MS_PER_WEEK);
            const mo = new Date(ts).toISOString().slice(0, 7);
            allWeeks.add(wk);
            allMonths.add(mo);
            if (ts >= cutoff180d) months180.add(mo);
            if (ts >= cutoff90d) weeks90.add(wk);
          }

          versionTimestamps.sort((a, b) => a.ts - b.ts);
          let npmCreator: string | null = null;
          for (const { ver } of versionTimestamps.slice(0, 5)) {
            const u = doc.versions?.[ver]?._npmUser?.name;
            if (typeof u === "string" && u.trim() && !KNOWN_BOT_LOGIN_RE.test(u)) {
              npmCreator = u.trim();
              break;
            }
          }
          const npmMaintainers: string[] = Array.isArray(doc.maintainers)
            ? doc.maintainers
                .map((m: any) => (typeof m === "string" ? m : m?.name ? String(m.name) : ""))
                .filter((m: string) => Boolean(m) && !KNOWN_BOT_LOGIN_RE.test(m))
            : [];

          const homepage = typeof v.homepage === "string" ? v.homepage : null;
          const repoUrl =
            typeof v.repository === "string"
              ? v.repository
              : typeof v.repository?.url === "string"
                ? v.repository.url
                : null;
          const githubRepo = extractGithubRepo(v.repository, homepage);
          const hasProvenance = Boolean(v.dist?.attestations?.provenance);
          const allDepNames = [
            ...Object.keys(v.dependencies ?? {}),
            ...Object.keys(v.peerDependencies ?? {}),
            ...Object.keys(v.optionalDependencies ?? {}),
          ];

          hydrated.push({
            name,
            latestVersion: latestVer,
            description: typeof v.description === "string" ? v.description : "",
            keywords: Array.isArray(v.keywords) ? v.keywords.map(String) : [],
            latestPublishedAt:
              times[latestVer] ?? times.modified ?? times.created ?? new Date(nowMs).toISOString(),
            createdAt: times.created ?? times[latestVer] ?? new Date(nowMs).toISOString(),
            versionCount: versionTimestamps.length || Object.keys(doc.versions ?? {}).length,
            role,
            effectDepKind,
            effectRange,
            npmDeprecated: Boolean(v.deprecated),
            hasProvenance,
            releaseWeeksLast90d: Math.min(13, weeks90.size),
            totalReleaseWeeks: allWeeks.size,
            releaseMonthsLast180d: Math.min(6, months180.size),
            totalReleaseMonths: allMonths.size,
            homepage,
            repositoryUrl: repoUrl,
            githubRepo,
            license:
              typeof v.license === "string"
                ? v.license
                : typeof v.license?.type === "string"
                  ? v.license.type
                  : null,
            npmCreator,
            npmMaintainers,
            allDepNames,
          });
        }),
      { concurrency: 5, discard: true }
    );

    // Stage 3: Weekly downloads (bulk for unscoped, polite for scoped)
    yield* Console.log(`[stage3] Fetching weekly downloads for ${hydrated.length} packages...`);
    const downloads = new Map<string, number | null>();
    const unscoped = hydrated.map((h) => h.name).filter((n) => !n.startsWith("@"));
    const scoped = hydrated.map((h) => h.name).filter((n) => n.startsWith("@"));

    for (let i = 0; i < unscoped.length; i += 100) {
      const chunk = unscoped.slice(i, i + 100);
      const data = (yield* fetchJsonOrNull(
        `https://api.npmjs.org/downloads/point/last-week/${chunk.join(",")}`
      )) as Record<string, { downloads?: number } | null> | null;
      if (data) {
        if (chunk.length === 1) {
          const single = data as unknown as { downloads?: number };
          downloads.set(chunk[0]!, typeof single.downloads === "number" ? single.downloads : 0);
        } else {
          for (const pkg of chunk) {
            const e = data[pkg];
            downloads.set(pkg, typeof e?.downloads === "number" ? e.downloads : 0);
          }
        }
      }
    }

    yield* Effect.forEach(
      scoped,
      (pkg) =>
        Effect.gen(function* () {
          yield* Effect.sleep(Duration.millis(90));
          const res = yield* fetchJsonWithRetry(
            `https://api.npmjs.org/downloads/point/last-week/${pkg}`
          );
          if (res.ok) {
            const data = res.data as { downloads?: number };
            downloads.set(pkg, typeof data.downloads === "number" ? data.downloads : 0);
          } else if (res.status === 404) {
            downloads.set(pkg, 0);
          } else {
            // Preserve previous weekly download count on transient 429
            downloads.set(pkg, prevByName.get(pkg)?.weeklyDownloads ?? null);
          }
        }),
      { concurrency: 3, discard: true }
    );

    // Stage 4: Batched GitHub GraphQL (metadata, 90d commits, external human PR/issues)
    const uniqueRepos = [
      ...new Set(
        hydrated
          .map((h) => h.githubRepo?.toLowerCase())
          .filter((r): r is string => Boolean(r))
      ),
    ];
    const ghToken = resolveGitHubToken();
    const ghMap = new Map<
      string,
      {
        readonly metrics: GitHubRepoMetrics;
        readonly extPrLogins: ReadonlyArray<string>;
        readonly extIssueLogins: ReadonlyArray<string>;
      }
    >();

    if (ghToken && uniqueRepos.length > 0) {
      yield* Console.log(
        `[stage4] Querying GitHub GraphQL for ${uniqueRepos.length} unique repositories...`
      );
      const since90dIso = new Date(nowMs - 90 * MS_PER_DAY).toISOString();
      const batches: string[][] = [];
      for (let i = 0; i < uniqueRepos.length; i += 12) {
        batches.push(uniqueRepos.slice(i, i + 12));
      }

      const client = yield* HttpClient.HttpClient;
      yield* Effect.forEach(
        batches,
        (batch) =>
          Effect.gen(function* () {
            const fields = batch
              .map((full, j) => {
                const [owner, name] = full.split("/");
                if (!owner || !name) return "";
                const safeO = owner.replace(/"/g, "");
                const safeN = name.replace(/"/g, "");
                return `r${j}: repository(owner: "${safeO}", name: "${safeN}") {
                  nameWithOwner
                  description
                  isArchived
                  stargazerCount
                  forkCount
                  homepageUrl
                  createdAt
                  pushedAt
                  defaultBranchRef {
                    target {
                      ... on Commit {
                        history(since: "${since90dIso}", first: 50) {
                          totalCount
                          nodes { committedDate }
                        }
                      }
                    }
                  }
                  pullRequests(states: MERGED, first: 40, orderBy: {field: UPDATED_AT, direction: DESC}) {
                    nodes { authorAssociation author { __typename login } }
                  }
                  issues(first: 40, orderBy: {field: UPDATED_AT, direction: DESC}) {
                    nodes { authorAssociation author { __typename login } }
                  }
                }`;
              })
              .filter(Boolean)
              .join("\n");

            const req = HttpClientRequest.post("https://api.github.com/graphql").pipe(
              HttpClientRequest.setHeader("Authorization", `Bearer ${ghToken}`),
              HttpClientRequest.setHeader("User-Agent", "effect-universe-indexer"),
              HttpClientRequest.bodyJsonUnsafe({ query: `query {\n${fields}\n}` })
            );
            const res = yield* client
              .execute(req)
              .pipe(
                Effect.timeoutOption(Duration.seconds(15)),
                Effect.orElseSucceed(() => Option.none())
              );
            if (Option.isNone(res) || res.value.status < 200 || res.value.status >= 300) {
              return;
            }
            const json = (yield* res.value.json.pipe(Effect.orElseSucceed(() => null))) as {
              data?: Record<string, any>;
            } | null;
            const data = json?.data ?? {};

            batch.forEach((full, j) => {
              const node = data[`r${j}`];
              if (!node) return;
              const history = node.defaultBranchRef?.target?.history;
              const commitDates: string[] = Array.isArray(history?.nodes)
                ? history.nodes
                    .map((n: any) => n?.committedDate)
                    .filter((d: unknown): d is string => typeof d === "string")
                : [];
              const activeWeeks = new Set(
                commitDates.map((iso) => Math.floor(Date.parse(iso) / MS_PER_WEEK))
              ).size;

              const extractExtHumans = (nodes: unknown): string[] => {
                if (!Array.isArray(nodes)) return [];
                const seen = new Set<string>();
                for (const item of nodes) {
                  const a = (item as any)?.author;
                  if (!a || a.__typename !== "User") continue;
                  if (INTERNAL_ASSOCIATIONS.has(String((item as any)?.authorAssociation ?? ""))) {
                    continue;
                  }
                  const login = typeof a.login === "string" ? a.login.trim().toLowerCase() : "";
                  if (!login || KNOWN_BOT_LOGIN_RE.test(login)) continue;
                  seen.add(login);
                }
                return [...seen];
              };

              const pushedAt = String(node.pushedAt ?? node.createdAt ?? new Date(nowMs).toISOString());
              const createdAt = typeof node.createdAt === "string" ? node.createdAt : undefined;
              ghMap.set(full, {
                metrics: {
                  repo: String(node.nameWithOwner ?? full),
                  description: typeof node.description === "string" ? node.description : null,
                  archived: Boolean(node.isArchived),
                  stars: Number(node.stargazerCount ?? 0),
                  forks: Number(node.forkCount ?? 0),
                  homepageUrl:
                    typeof node.homepageUrl === "string" && node.homepageUrl.trim()
                      ? node.homepageUrl.trim()
                      : null,
                  pushedAt,
                  daysSincePush: daysBetween(pushedAt, nowMs),
                  createdAt,
                  repoAgeDays: createdAt ? daysBetween(createdAt, nowMs) : undefined,
                  commitsLast90d: Number(history?.totalCount ?? 0),
                  activeWeeksLast90d: activeWeeks,
                },
                extPrLogins: extractExtHumans(node.pullRequests?.nodes),
                extIssueLogins: extractExtHumans(node.issues?.nodes),
              });
            });
          }),
        { concurrency: 4, discard: true }
      );
    } else {
      yield* Console.log(
        "[stage4] Warning: No GITHUB_TOKEN found; skipping GitHub signals."
      );
    }

    // Build IndexedPackage records + intra-ecosystem dependents
    const getScope = (pkgName: string) =>
      pkgName.startsWith("@") ? pkgName.split("/")[0]!.toLowerCase() : null;

    const prelim = hydrated.map((h) => {
      const ghEntry = h.githubRepo ? ghMap.get(h.githubRepo.toLowerCase()) : undefined;
      const owner = h.githubRepo?.split("/")[0]?.toLowerCase() ?? null;
      const authorKey = owner
        ? `gh:${owner}`
        : h.npmCreator
          ? `npm:${h.npmCreator.toLowerCase()}`
          : `pkg:${h.name}`;

      // Lightweight repo ownership spoof check for high-star repos under unrelated scopes
      const scope = getScope(h.name)?.replace(/^@/, "") ?? null;
      const stars = ghEntry?.metrics.stars ?? 0;
      const repoName = h.githubRepo?.split("/")[1]?.toLowerCase() ?? "";
      const repoOwnershipMismatch = Boolean(
        ghEntry &&
          stars >= 250 &&
          scope &&
          owner &&
          scope !== owner &&
          !owner.includes(scope) &&
          !repoName.includes(scope) &&
          h.hasProvenance !== true &&
          !h.npmMaintainers.some((m) => m.toLowerCase() === owner)
      );

      let github: GitHubRepoMetrics | null = null;
      if (ghEntry && !repoOwnershipMismatch) {
        const excluded = new Set<string>(
          [
            owner ?? "",
            h.npmCreator?.toLowerCase() ?? "",
            ...h.npmMaintainers.map((m) => m.toLowerCase()),
          ].filter(Boolean)
        );
        github = {
          ...ghEntry.metrics,
          externalPrContributors: ghEntry.extPrLogins.filter((u) => !excluded.has(u)).length,
          externalIssueAuthors: ghEntry.extIssueLogins.filter((u) => !excluded.has(u)).length,
        };
      }

      const vt = detectEffectTarget(h.effectRange, h.latestPublishedAt, timeline);
      const ageDays = daysBetween(h.createdAt, nowMs);
      const daysSincePublish = daysBetween(h.latestPublishedAt, nowMs);
      const healthInfo = classifyHealth(h.npmDeprecated, vt.target, daysSincePublish, github);
      const createdMs = Date.parse(h.createdAt);
      const survivedV4Migration = Boolean(
        Number.isFinite(createdMs) &&
          Number.isFinite(v4GaMs) &&
          createdMs < v4GaMs &&
          (vt.target === "v4" || vt.target === "v3+v4")
      );

      const pkg: IndexedPackage = {
        name: h.name,
        latestVersion: h.latestVersion,
        description: h.description,
        keywords: h.keywords,
        latestPublishedAt: h.latestPublishedAt,
        createdAt: h.createdAt,
        ageDays,
        daysSincePublish,
        versionCount: h.versionCount,
        role: h.role,
        effectDepKind: h.effectDepKind,
        effectRange: h.effectRange,
        effectTarget: vt.target,
        satisfiesLatestV4: vt.satisfiesLatestV4,
        satisfiesLatestV3: vt.satisfiesLatestV3,
        effectMinorsBehindV4: vt.minorsBehindV4,
        health: healthInfo.health,
        healthReasons: healthInfo.reasons,
        npmDeprecated: h.npmDeprecated,
        hasProvenance: h.hasProvenance,
        weeklyDownloads: downloads.get(h.name) ?? null,
        releaseWeeksLast90d: h.releaseWeeksLast90d,
        totalReleaseWeeks: h.totalReleaseWeeks,
        releaseMonthsLast180d: h.releaseMonthsLast180d,
        totalReleaseMonths: h.totalReleaseMonths,
        survivedV4Migration,
        ecosystemDependents: 0,
        repoOwnershipMismatch,
        homepage: h.homepage,
        repositoryUrl: h.repositoryUrl,
        license: h.license,
        authorKey,
        github,
      };
      return { pkg, allDepNames: h.allDepNames };
    });

    const pkgByName = new Map(prelim.map((x) => [x.pkg.name, x.pkg]));
    const depsByPkg = new Map<string, Set<string>>();
    for (const { pkg, allDepNames } of prelim) {
      const myScope = getScope(pkg.name);
      for (const dep of allDepNames) {
        const target = pkgByName.get(dep);
        if (!target || target.authorKey === pkg.authorKey) continue;
        const tScope = getScope(dep);
        if (myScope && tScope && myScope === tScope) continue;
        const set = depsByPkg.get(dep) ?? new Set<string>();
        set.add(pkg.authorKey);
        depsByPkg.set(dep, set);
      }
    }

    const packages: IndexedPackage[] = prelim.map(({ pkg }) => ({
      ...pkg,
      ecosystemDependents: depsByPkg.get(pkg.name)?.size ?? 0,
    }));

    // Carry forward any previously indexed package whose packument temporarily failed (e.g. 429)
    // so a transient npm hiccup never drops an active repo for a week.
    const freshNames = new Set(packages.map((p) => p.name));
    for (const [name, prevPkg] of prevByName) {
      if (!freshNames.has(name) && matchedNames.includes(name)) {
        packages.push(prevPkg);
      }
    }

    return {
      generatedAt: new Date(nowMs).toISOString(),
      effectContext: {
        latestV4: timeline.latestV4,
        latestV3: timeline.latestV3,
        v4GaDate: timeline.v4GaDate,
      },
      packages,
    } satisfies IndexDocument;
  });
