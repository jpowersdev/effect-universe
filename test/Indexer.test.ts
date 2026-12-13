import { describe, expect, test } from "bun:test"
import { buildPackageIdentities, computeEcosystemDependents, extractPrimaryCommitAuthors } from "../src/Indexer.ts"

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
