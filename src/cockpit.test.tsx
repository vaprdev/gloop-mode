import { expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import { Cockpit } from "./cockpit"

test("cockpit renders a deterministic mocked session", async () => {
  const setup = await testRender(() => <Cockpit frozen />, { width: 80, height: 24 })
  await setup.renderOnce()
  const frame = setup.captureCharFrame()
  expect(frame).toContain("MOCK SESSION COCKPIT")
  expect(frame).toContain("TRANSCRIPT MARSH")
  expect(frame).not.toContain("POND SIGNAL")
  setup.renderer.destroy()
})
