import { describe, expect, test } from "bun:test"
import { formatPackageList } from "../src/Renderer.ts"

describe("formatPackageList", () => {
  test("trims long package lists to fit within the single-line header width budget", () => {
    expect(
      formatPackageList({
        repoFull: "advait/effect-durable-agent",
        packageNames: [
          "effect-durable-agent",
          "effect-durable-agent-cloudflare",
          "effect-durable-agent-celld"
        ],
        hasDocs: false
      })
    ).toBe("`effect-durable-agent` +2 more")
  })

  test("accounts for docs link and +N more suffix when deciding how many packages fit", () => {
    const withoutDocs = formatPackageList({
      repoFull: "frondruntime/frond",
      packageNames: ["@frondruntime/core", "@frondruntime/react", "@frondruntime/devtools"],
      hasDocs: false
    })
    const withDocs = formatPackageList({
      repoFull: "frondruntime/frond",
      packageNames: ["@frondruntime/core", "@frondruntime/react", "@frondruntime/devtools"],
      hasDocs: true
    })

    expect(withoutDocs).toBe("`@frondruntime/core`, `@frondruntime/react`, `@frondruntime/devtools`")
    expect(withDocs).toBe("`@frondruntime/core`, `@frondruntime/react` +1 more")
  })

  test("always displays at least the flagship package even when very long", () => {
    expect(
      formatPackageList({
        repoFull: "systemfsoftware/stryker-js-effect",
        packageNames: ["@systemfsoftware/stryker-js-plugin-interface", "@systemfsoftware/stryker-js-core"],
        hasDocs: true
      })
    ).toBe("`@systemfsoftware/stryker-js-plugin-interface` +1 more")
  })
})
