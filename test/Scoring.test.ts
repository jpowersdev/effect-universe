import { describe, expect, test } from "bun:test"
import { Array } from "effect"
import type { IndexedPackage } from "../src/Indexer.ts"
import {
  computePackageScore,
  extractDedicatedSiteUrl,
  type ScoredRepository,
  selectCuratedRepositories
} from "../src/Scoring.ts"

function makePackage(overrides: Partial<IndexedPackage> = {}): IndexedPackage {
  return {
    name: "effect-example",
    latestVersion: "1.0.0",
    description: "Example library for Effect",
    keywords: ["effect"],
    latestPublishedAt: "2026-12-01T00:00:00.000Z",
    createdAt: "2026-06-01T00:00:00.000Z",
    ageDays: 194,
    daysSincePublish: 11,
    versionCount: 8,
    role: "built_for_effect",
    effectDepKind: "peer",
    effectRange: "^4.0.0",
    effectTarget: "v4",
    satisfiesLatestV4: true,
    satisfiesLatestV3: false,
    effectMinorsBehindV4: 0,
    health: "active",
    healthReasons: ["recent_activity_11d"],
    npmDeprecated: false,
    hasProvenance: true,
    weeklyDownloads: 4000,
    releaseWeeksLast90d: 4,
    totalReleaseWeeks: 8,
    releaseMonthsLast180d: 4,
    totalReleaseMonths: 6,
    survivedV4Migration: true,
    ecosystemDependents: 0,
    repoOwnershipMismatch: false,
    homepage: null,
    repositoryUrl: "https://github.com/acme/effect-example",
    license: "MIT",
    authorKey: "gh:acme",
    github: {
      repo: "acme/effect-example",
      description: "Example library for Effect",
      archived: false,
      stars: 10,
      forks: 0,
      homepageUrl: null,
      pushedAt: "2026-12-05T00:00:00.000Z",
      daysSincePush: 7,
      createdAt: "2026-06-01T00:00:00.000Z",
      repoAgeDays: 194,
      commitsLast90d: 20,
      activeWeeksLast90d: 5,
      externalPrContributors: 0,
      externalIssueAuthors: 0
    },
    ...overrides
  }
}

describe("computePackageScore", () => {
  test("halves download weight when GitHub stars === 0 and restores full weight at 1+ stars", () => {
    const zeroStarHighDl = makePackage({
      weeklyDownloads: 4000,
      github: {
        ...makePackage().github!,
        stars: 0
      }
    })
    const zeroStarLowDl = makePackage({
      weeklyDownloads: 0,
      github: {
        ...makePackage().github!,
        stars: 0
      }
    })
    const oneStarHighDl = makePackage({
      weeklyDownloads: 4000,
      github: {
        ...makePackage().github!,
        stars: 1
      }
    })
    const oneStarLowDl = makePackage({
      weeklyDownloads: 0,
      github: {
        ...makePackage().github!,
        stars: 1
      }
    })

    const zeroStarDlDelta = computePackageScore(zeroStarHighDl) - computePackageScore(zeroStarLowDl)
    const oneStarDlDelta = computePackageScore(oneStarHighDl) - computePackageScore(oneStarLowDl)

    expect(zeroStarDlDelta).toBeCloseTo(Math.log10(4001) * 0.375, 6)
    expect(oneStarDlDelta).toBeCloseTo(Math.log10(4001) * 0.75, 6)
  })

  test("halves null-download fallback when stars === 0", () => {
    const zeroStarNullDl = makePackage({
      weeklyDownloads: null,
      github: {
        ...makePackage().github!,
        stars: 0
      }
    })
    const zeroStarZeroDl = makePackage({
      weeklyDownloads: 0,
      github: {
        ...makePackage().github!,
        stars: 0
      }
    })
    const starredNullDl = makePackage({
      weeklyDownloads: null,
      github: {
        ...makePackage().github!,
        stars: 5
      }
    })
    const starredZeroDl = makePackage({
      weeklyDownloads: 0,
      github: {
        ...makePackage().github!,
        stars: 5
      }
    })

    expect(computePackageScore(zeroStarNullDl) - computePackageScore(zeroStarZeroDl)).toBeCloseTo(0.7, 6)
    expect(computePackageScore(starredNullDl) - computePackageScore(starredZeroDl)).toBeCloseTo(1.4, 6)
  })
})

describe("extractDedicatedSiteUrl", () => {
  test("accepts HTTPS dedicated docs URLs and rejects HTTP or generic host URLs", () => {
    expect(extractDedicatedSiteUrl("https://effect-lib.dev/docs")).toBe("https://effect-lib.dev/docs")
    expect(extractDedicatedSiteUrl("http://griddlegriddle.github.io/Griddle/")).toBeNull()
    expect(extractDedicatedSiteUrl("https://github.com/acme/effect-lib")).toBeNull()
  })
})

const makeScored = (repoKey: string, score: number): ScoredRepository => {
  const pkg = makePackage()
  return {
    repoKey,
    repoFull: repoKey,
    url: `https://github.com/${repoKey}`,
    docsUrl: null,
    githubDescription: "",
    flagship: pkg,
    packages: [pkg],
    score,
    target: "v4",
    health: "active",
    stars: 5,
    downloads: 500
  }
}

describe("selectCuratedRepositories hysteresis", () => {
  test("retains previously curated repos down to cutoff - 0.5 while requiring full cutoff for new repos", () => {
    const repos = [
      makeScored("acme/new-borderline", 5.7),
      makeScored("acme/prev-borderline", 5.7),
      makeScored("acme/prev-too-low", 5.4),
      makeScored("acme/new-strong", 6.1)
    ]
    const selected = selectCuratedRepositories(repos, 6.0, {
      previouslyCuratedRepoKeys: new Set(["acme/prev-borderline", "acme/prev-too-low"])
    })
    expect(Array.map(selected, (r) => r.repoKey)).toEqual(["acme/prev-borderline", "acme/new-strong"])
  })
})
