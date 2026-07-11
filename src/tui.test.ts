import { expect, test } from "bun:test"
import type { TuiPluginApi } from "@opencode-ai/plugin/tui"
import plugin from "./tui"

test("plugin toggles gloop and restores host state on disposal", async () => {
  const values = new Map<string, unknown>()
  let selected = "opencode"
  let dispose = () => {}
  let toggle = () => {}
  const renderer = { targetFps: 12, maxFps: 60 }
  const api = {
    keymap: {
      registerLayer(layer: { commands: Array<{ run(): void }> }) {
        toggle = layer.commands[0]!.run
      },
    },
    kv: {
      get(key: string, fallback: unknown) {
        return values.get(key) ?? fallback
      },
      set(key: string, value: unknown) {
        values.set(key, value)
      },
    },
    lifecycle: {
      onDispose(fn: () => void) {
        dispose = fn
      },
    },
    renderer,
    slots: { register: () => "vaprdev.gloop-mode" },
    theme: {
      get selected() {
        return selected
      },
      has: (name: string) => name === "gloop" || name === "opencode",
      install: async () => {},
      set(name: string) {
        selected = name
        return true
      },
    },
    ui: { toast: () => {} },
  } as unknown as TuiPluginApi

  await plugin.tui(api, undefined, {} as never)
  expect(selected).toBe("gloop")
  expect(renderer).toEqual({ targetFps: 12, maxFps: 18 })

  toggle()
  expect(selected).toBe("opencode")
  toggle()
  expect(selected).toBe("gloop")

  dispose()
  expect(selected).toBe("opencode")
  expect(renderer).toEqual({ targetFps: 12, maxFps: 60 })
})
