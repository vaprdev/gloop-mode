import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import { GloopSurface, sampleGloop } from "./gloop"

describe("sampleGloop", () => {
  test("loops cleanly across its animation period", () => {
    const start = Array.from({ length: 80 * 24 }, (_, index) =>
      sampleGloop(index % 80, Math.floor(index / 80), 80, 24, 0, 0.7),
    )
    const end = Array.from({ length: 80 * 24 }, (_, index) =>
      sampleGloop(index % 80, Math.floor(index / 80), 80, 24, 8_000, 0.7),
    )
    expect(end).toEqual(start)
  })

  test("does not snap at the breath boundary", () => {
    const difference = Array.from({ length: 80 * 24 }, (_, index) => {
      const x = index % 80
      const y = Math.floor(index / 80)
      return Math.abs(sampleGloop(x, y, 80, 24, 7_999, 0.7).density - sampleGloop(x, y, 80, 24, 0, 0.7).density)
    })
    expect(difference.reduce((sum, value) => sum + value, 0) / difference.length).toBeLessThan(0.02)
  })

  test("keeps all channels normalized", () => {
    for (let time = 0; time <= 8_000; time += 250) {
      const sample = sampleGloop(17, 5, 80, 24, time, 1)
      expect(sample.density).toBeWithin(0, 1)
      expect(sample.highlight).toBeWithin(0, 1)
      expect(sample.lagoon).toBeWithin(0, 1)
    }
  })

  test("leaves the center readable more often than the edge", () => {
    const edge = sampleGloop(20, 0, 80, 24, 1_600, 0.6)
    const center = sampleGloop(40, 12, 80, 24, 1_600, 0.6)
    expect(edge.density).toBeGreaterThan(center.density)
  })
})

test("static logo renders in a deterministic cockpit frame", async () => {
  const setup = await testRender(() => <GloopSurface frozen height={8} variant="logo" width={48} />, {
    width: 48,
    height: 8,
  })
  await setup.renderOnce()
  expect(setup.captureCharFrame()).toContain("G  GG")
  setup.renderer.destroy()
})
