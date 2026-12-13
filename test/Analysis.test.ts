import { describe, expect, test } from "bun:test"
import { Option } from "effect"
import {
  buildPackageIdentities,
  classifyDepAndRole,
  classifyHealth,
  computeEcosystemDependents,
  detectEffectTarget,
  extractPrimaryCommitAuthors,
  isRepoOwnershipMismatch,
  selectPackumentVersion
} from "../src/Analysis.ts"
import type { EffectTimeline } from "../src/Npm.ts"

const SAMPLE_TIMELINE: EffectTimeline = {
  latestV4: "4.2.1",
  latestV3: "3.22.6",
  v4GaDate: "2026-10-01T00:00:00.000Z",
  v4BetaStartDate: "2026-02-18T00:00:00.000Z",
  v3GaDate: "2024-04-16T00:00:00.000Z",
  v4Minors: [
    { minor: "4.0", date: "2026-10-01T00:00:00.000Z" },
    { minor: "4.1", date: "2026-11-01T00:00:00.000Z" },
    { minor: "4.2", date: "2026-12-01T00:00:00.000Z" }
  ]
}

describe("extractPrimaryCommitAuthors", () => {
  test("keeps primary human authors and ignores bots and drive-by contributors", () => {
    const logins = [
      "jpowersdev",
      "jpowersdev",
      "jpowersdev",
      "jpowersdev",
      "jpowersdev",
      "jpowersdev",
      "jpowersdev",
      "jpowersdev",
      "drive-by-user",
      "dependabot[bot]",
      "renovate-bot"
    ]
    expect(extractPrimaryCommitAuthors(logins)).toEqual(["jpowersdev"])
  })

  test("keeps two co-maintainers splitting commits", () => {
    const logins = ["alice", "alice", "alice", "bob", "bob", "bob", "carol"]
    expect(extractPrimaryCommitAuthors(logins)).toEqual(["alice", "bob"])
  })

  test("handles single-commit repo", () => {
    expect(extractPrimaryCommitAuthors(["Alice"])).toEqual(["alice"])
  })
})

describe("computeEcosystemDependents", () => {
  test("excludes personal repo <-> solo org self-dependencies via shared npm maintainer", () => {
    const effectAgent = {
      name: "@jpowersdev/effect-agent",
      authorKey: "gh:jpowersdev",
      identities: buildPackageIdentities({
        owner: "jpowersdev",
        scope: "@jpowersdev",
        npmCreator: "jpowersdev",
        npmMaintainers: ["jpowersdev"],
        primaryCommitAuthors: ["jpowersdev"]
      }),
      allDepNames: ["effect"]
    }

    const striderBrowser = {
      name: "@usestrider/browser",
      authorKey: "gh:usestrider",
      identities: buildPackageIdentities({
        owner: "usestrider",
        scope: "@usestrider",
        npmCreator: "jpowersdev",
        npmMaintainers: ["jpowersdev"],
        primaryCommitAuthors: ["jpowersdev"]
      }),
      allDepNames: ["effect", "@jpowersdev/effect-agent"]
    }

    const counts = computeEcosystemDependents([effectAgent, striderBrowser])
    expect(counts.get("@jpowersdev/effect-agent") ?? 0).toBe(0)
  })

  test("excludes cross-org dependency when primary GitHub commit author overlaps despite different npm handles", () => {
    const lib = {
      name: "my-lib",
      authorKey: "gh:alice",
      identities: buildPackageIdentities({
        owner: "alice",
        scope: null,
        npmCreator: "alice-npm",
        npmMaintainers: ["alice-npm"],
        primaryCommitAuthors: ["alice"]
      }),
      allDepNames: ["effect"]
    }

    const orgApp = {
      name: "@alice-org/tool",
      authorKey: "gh:alice-org",
      identities: buildPackageIdentities({
        owner: "alice-org",
        scope: "@alice-org",
        npmCreator: null,
        npmMaintainers: ["alice-org-release"],
        primaryCommitAuthors: ["alice"]
      }),
      allDepNames: ["effect", "my-lib"]
    }

    const counts = computeEcosystemDependents([lib, orgApp])
    expect(counts.get("my-lib") ?? 0).toBe(0)
  })

  test("counts external org once even when multiple packages and engineers in that org depend on the target", () => {
    const target = {
      name: "@jpowersdev/effect-agent",
      authorKey: "gh:jpowersdev",
      identities: buildPackageIdentities({
        owner: "jpowersdev",
        scope: "@jpowersdev",
        npmCreator: "jpowersdev",
        npmMaintainers: ["jpowersdev"],
        primaryCommitAuthors: ["jpowersdev"]
      }),
      allDepNames: ["effect"]
    }

    const acmeA = {
      name: "@acme/a",
      authorKey: "gh:acme",
      identities: buildPackageIdentities({
        owner: "acme",
        scope: "@acme",
        npmCreator: "bob",
        npmMaintainers: ["bob"],
        primaryCommitAuthors: ["bob"]
      }),
      allDepNames: ["effect", "@jpowersdev/effect-agent"]
    }

    const acmeB = {
      name: "@acme/b",
      authorKey: "gh:acme",
      identities: buildPackageIdentities({
        owner: "acme",
        scope: "@acme",
        npmCreator: "carol",
        npmMaintainers: ["carol"],
        primaryCommitAuthors: ["carol"]
      }),
      allDepNames: ["effect", "@jpowersdev/effect-agent"]
    }

    const otherOrg = {
      name: "@other/sdk",
      authorKey: "gh:other",
      identities: buildPackageIdentities({
        owner: "other",
        scope: "@other",
        npmCreator: "dave",
        npmMaintainers: ["dave"],
        primaryCommitAuthors: ["dave"]
      }),
      allDepNames: ["effect", "@jpowersdev/effect-agent"]
    }

    const counts = computeEcosystemDependents([target, acmeA, acmeB, otherOrg])
    expect(counts.get("@jpowersdev/effect-agent")).toBe(2)
  })

  test("does not drop repo owners matching bot patterns like vercel", () => {
    const ids = buildPackageIdentities({
      owner: "vercel",
      scope: "@vercel",
      npmCreator: "vercel-release-bot",
      npmMaintainers: ["vercel-release-bot"],
      primaryCommitAuthors: []
    })
    expect(ids.has("handle:vercel")).toBe(true)
    expect(ids.has("scope:@vercel")).toBe(true)
    expect(ids.has("handle:vercel-release-bot")).toBe(false)
  })
})

describe("classifyDepAndRole", () => {
  test("classifies peer effect libraries and standalone tooling", () => {
    expect(
      classifyDepAndRole({
        name: "effect-pg",
        peerDependencies: { effect: "^4.0.0" }
      })
    ).toEqual({
      role: "built_for_effect",
      effectDepKind: "peer",
      effectRange: "^4.0.0"
    })

    expect(
      classifyDepAndRole({
        name: "oxlint-plugin-effect",
        description: "Oxlint plugin for Effect",
        keywords: ["effect"]
      })
    ).toEqual({
      role: "effect_tooling",
      effectDepKind: "none",
      effectRange: null
    })

    expect(
      classifyDepAndRole({
        name: "eslint-plugin-react-you-might-not-need-an-effect",
        description: "Catch unnecessary React useEffect hooks",
        keywords: ["react", "effect", "eslint"]
      })
    ).toEqual({
      role: "noise",
      effectDepKind: "none",
      effectRange: null
    })
  })
})

describe("detectEffectTarget & classifyHealth", () => {
  test("detects v4, minors behind, and health transitions", () => {
    const v4OldMinor = detectEffectTarget("~4.0.0", "2026-10-15T00:00:00.000Z", SAMPLE_TIMELINE)
    expect(v4OldMinor).toEqual({
      target: "v4",
      satisfiesLatestV4: false,
      satisfiesLatestV3: false,
      minorsBehindV4: 2
    })

    expect(classifyHealth(false, "v4", 10, null).health).toBe("active")
    expect(classifyHealth(true, "v4", 10, null).health).toBe("deprecated")
    expect(classifyHealth(false, "v2", 10, null).health).toBe("abandoned")
  })

  test("keeps pre-GA beta/RC ranges as v4-beta while accepting post-GA RC caret ranges", () => {
    expect(detectEffectTarget("^4.0.0-beta.23", "2026-03-02T00:00:00.000Z", SAMPLE_TIMELINE)).toEqual({
      target: "v4-beta",
      satisfiesLatestV4: false,
      satisfiesLatestV3: false,
      minorsBehindV4: 0
    })

    expect(detectEffectTarget(">=4.0.0-beta.52 <4.0.1", "2026-06-22T00:00:00.000Z", SAMPLE_TIMELINE)).toEqual({
      target: "v4-beta",
      satisfiesLatestV4: false,
      satisfiesLatestV3: false,
      minorsBehindV4: 0
    })

    expect(detectEffectTarget("^4.0.0-rc.112", "2026-09-11T00:00:00.000Z", SAMPLE_TIMELINE)).toEqual({
      target: "v4-beta",
      satisfiesLatestV4: false,
      satisfiesLatestV3: false,
      minorsBehindV4: 0
    })

    // Post-GA publish with RC lower bound still satisfies v4 GA
    expect(detectEffectTarget("^4.0.0-rc.117", "2026-12-11T00:00:00.000Z", SAMPLE_TIMELINE)).toEqual({
      target: "v4",
      satisfiesLatestV4: true,
      satisfiesLatestV3: false,
      minorsBehindV4: 0
    })

    // Non-prerelease ^4.0.0 published just before GA still targets v4 GA
    expect(detectEffectTarget("^4.0.0", "2026-09-27T00:00:00.000Z", SAMPLE_TIMELINE)).toEqual({
      target: "v4",
      satisfiesLatestV4: true,
      satisfiesLatestV3: false,
      minorsBehindV4: 0
    })

    // Exact RC pin stays v4-beta even if published after GA
    expect(detectEffectTarget("4.0.0-rc.115", "2026-10-09T00:00:00.000Z", SAMPLE_TIMELINE)).toEqual({
      target: "v4-beta",
      satisfiesLatestV4: false,
      satisfiesLatestV3: false,
      minorsBehindV4: 0
    })
  })

  test("handles v3 open-ended ranges, <4.0.0 upper bounds, and v2 prereleases", () => {
    // Pre-GA open-ended >=3.x stays v3
    expect(detectEffectTarget(">=3.13.0", "2026-08-14T00:00:00.000Z", SAMPLE_TIMELINE).target).toBe("v3")
    // Post-GA dual range becomes v3+v4
    expect(detectEffectTarget("^3.0.0 || >=4.0.0-beta", "2026-10-12T00:00:00.000Z", SAMPLE_TIMELINE).target).toBe(
      "v3+v4"
    )
    // Standard v3-only range with <4.0.0 must never flip to v4-beta
    expect(detectEffectTarget(">=3.19.15 <4.0.0", "2026-02-08T00:00:00.000Z", SAMPLE_TIMELINE).target).toBe("v3")
    expect(detectEffectTarget(">=3.19.15 <4.0.0", "2026-11-15T00:00:00.000Z", SAMPLE_TIMELINE).target).toBe("v3")
    // Exact v2 prereleases still classify as v2
    expect(detectEffectTarget("2.0.0-next.48", "2023-10-16T00:00:00.000Z", SAMPLE_TIMELINE).target).toBe("v2")
  })
})

describe("selectPackumentVersion", () => {
  const nowMs = Date.parse("2026-12-12T00:00:00.000Z")

  test("keeps latest when latest already targets v4 GA", () => {
    const selected = selectPackumentVersion(
      {
        distTags: { latest: "1.0.0", next: "2.0.0-next.1" },
        versions: {
          "1.0.0": { name: "effect-lib", peerDependencies: { effect: "^4.0.0" } },
          "2.0.0-next.1": { name: "effect-lib", peerDependencies: { effect: "^4.2.0" } }
        },
        time: {
          "1.0.0": "2026-11-01T00:00:00.000Z",
          "2.0.0-next.1": "2026-12-01T00:00:00.000Z"
        }
      },
      SAMPLE_TIMELINE,
      nowMs
    )
    expect(selected).toEqual(Option.some({ distTag: "latest", version: "1.0.0" }))
  })

  test("promotes newer active beta/alpha tag targeting v4 GA when latest is pre-GA or v3", () => {
    const betaPromoted = selectPackumentVersion(
      {
        distTags: { latest: "0.1.0-beta.1", beta: "0.1.0-beta.50" },
        versions: {
          "0.1.0-beta.1": { name: "@yielded/auth", peerDependencies: { effect: "^4.0.0-rc.112" } },
          "0.1.0-beta.50": { name: "@yielded/auth", peerDependencies: { effect: "^4.1.4" } }
        },
        time: {
          "0.1.0-beta.1": "2026-09-11T00:00:00.000Z",
          "0.1.0-beta.50": "2026-12-01T00:00:00.000Z"
        }
      },
      SAMPLE_TIMELINE,
      nowMs
    )
    expect(betaPromoted).toEqual(Option.some({ distTag: "beta", version: "0.1.0-beta.50" }))

    const alphaPromoted = selectPackumentVersion(
      {
        distTags: { latest: "1.0.0", beta: "0.2.1-beta.3", alpha: "2.0.0-alpha.1" },
        versions: {
          "1.0.0": { name: "effect-query", peerDependencies: { effect: "^4.0.0-beta.23" } },
          "0.2.1-beta.3": { name: "effect-query", peerDependencies: { effect: "^3.18.4" } },
          "2.0.0-alpha.1": { name: "effect-query", peerDependencies: { effect: "^4.0.0" } }
        },
        time: {
          "0.2.1-beta.3": "2025-11-01T00:00:00.000Z",
          "1.0.0": "2026-03-02T00:00:00.000Z",
          "2.0.0-alpha.1": "2026-11-10T00:00:00.000Z"
        }
      },
      SAMPLE_TIMELINE,
      nowMs
    )
    expect(alphaPromoted).toEqual(Option.some({ distTag: "alpha", version: "2.0.0-alpha.1" }))
  })

  test("ignores pre-GA, older, deprecated, and ephemeral tags", () => {
    const stillRc = selectPackumentVersion(
      {
        distTags: { latest: "0.1.0-beta.100", beta: "0.1.0-beta.111", canary: "0.1.0-canary.9" },
        versions: {
          "0.1.0-beta.100": { name: "@effect-agent/ai", peerDependencies: { effect: "^4.0.0-rc.115" } },
          "0.1.0-beta.111": { name: "@effect-agent/ai", peerDependencies: { effect: "^4.0.0-rc.115" } },
          "0.1.0-canary.9": { name: "@effect-agent/ai", peerDependencies: { effect: "^4.1.0" } }
        },
        time: {
          "0.1.0-beta.100": "2026-09-17T00:00:00.000Z",
          "0.1.0-beta.111": "2026-09-25T00:00:00.000Z",
          "0.1.0-canary.9": "2026-12-01T00:00:00.000Z"
        }
      },
      SAMPLE_TIMELINE,
      nowMs
    )
    expect(stillRc).toEqual(Option.some({ distTag: "latest", version: "0.1.0-beta.100" }))

    const olderOrDeprecated = selectPackumentVersion(
      {
        distTags: { latest: "1.2.0", beta: "2.0.0-beta.1", next: "2.0.0-next.1" },
        versions: {
          "1.2.0": { name: "effect-old", peerDependencies: { effect: "^3.20.0" } },
          "2.0.0-beta.1": { name: "effect-old", peerDependencies: { effect: "^4.0.0" } },
          "2.0.0-next.1": { name: "effect-old", deprecated: "old", peerDependencies: { effect: "^4.1.0" } }
        },
        time: {
          "1.2.0": "2026-12-01T00:00:00.000Z",
          "2.0.0-beta.1": "2026-11-01T00:00:00.000Z",
          "2.0.0-next.1": "2026-12-05T00:00:00.000Z"
        }
      },
      SAMPLE_TIMELINE,
      nowMs
    )
    expect(olderOrDeprecated).toEqual(Option.some({ distTag: "latest", version: "1.2.0" }))
  })
})

describe("isRepoOwnershipMismatch", () => {
  test("flags unverified scoped packages pointing at unrelated popular repos", () => {
    expect(
      isRepoOwnershipMismatch({
        hasGitHubMetrics: true,
        stars: 1000,
        scope: "myfork",
        owner: "popular-org",
        repoName: "popular-repo",
        hasProvenance: false,
        npmMaintainers: ["someone-else"]
      })
    ).toBe(true)
  })
})
