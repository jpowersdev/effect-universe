import { describe, expect, test } from "bun:test"
import {
  buildPackageIdentities,
  classifyDepAndRole,
  classifyHealth,
  computeEcosystemDependents,
  detectEffectTarget,
  extractPrimaryCommitAuthors,
  isRepoOwnershipMismatch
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
