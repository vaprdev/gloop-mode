/** @jsxImportSource @opentui/solid */
import type { TuiPlugin, TuiPluginApi, TuiPluginModule } from "@opencode-ai/plugin/tui"
import { Show, createMemo, createSignal } from "solid-js"
import { fileURLToPath } from "node:url"
import { GloopSurface } from "./gloop"

const id = "vaprdev.gloop-mode"
const enabledKey = "gloop_mode.enabled"

function sessionEnergy(api: TuiPluginApi) {
  const route = api.route.current
  if (route.name === "home") return 0.35
  if (route.name !== "session" || !route.params || typeof route.params.sessionID !== "string") return 0.5
  const status = api.state.session.status(route.params.sessionID)
  if (status?.type === "busy") return 1
  if (status?.type === "retry") return 0.82
  return 0.42
}

function Membrane(props: { api: TuiPluginApi; frozen: boolean }) {
  const energy = createMemo(() => sessionEnergy(props.api))
  return (
    <GloopSurface
      energy={energy()}
      frozen={props.frozen}
      height="100%"
      left={0}
      position="absolute"
      top={0}
      variant="overlay"
      width="100%"
      zIndex={2_000}
    />
  )
}

function HomeMark(props: { api: TuiPluginApi; frozen: boolean }) {
  return (
    <box alignItems="center" paddingTop={1} width="100%">
      <GloopSurface energy={0.58} frozen={props.frozen} height={8} variant="logo" width={48} />
      <text fg={props.api.theme.current.textMuted}>FLUBBER ONLINE / POND SIGNAL NOMINAL</text>
    </box>
  )
}

const tui: TuiPlugin = async (api) => {
  const frozen = process.env.GLOOP_STATIC === "1"
  const previousTheme = api.theme.selected === "gloop" ? "opencode" : api.theme.selected
  const previousTargetFps = api.renderer.targetFps
  const previousMaxFps = api.renderer.maxFps
  const [enabled, setEnabled] = createSignal(api.kv.get(enabledKey, true))

  await api.theme.install(fileURLToPath(new URL("../themes/gloop.json", import.meta.url)))
  if (enabled() && api.theme.has("gloop")) api.theme.set("gloop")
  if (!frozen) {
    api.renderer.targetFps = Math.min(previousTargetFps, 18)
    api.renderer.maxFps = Math.min(previousMaxFps, 18)
  }

  api.lifecycle.onDispose(() => {
    api.renderer.targetFps = previousTargetFps
    api.renderer.maxFps = previousMaxFps
    if (api.theme.selected === "gloop" && api.theme.has(previousTheme)) api.theme.set(previousTheme)
  })

  api.keymap.registerLayer({
    commands: [
      {
        name: "gloop.toggle",
        title: "Toggle gloop mode",
        desc: "Toggle the breathing membrane and paired forest theme",
        category: "Gloop",
        namespace: "palette",
        slashName: "gloop",
        run() {
          const next = !enabled()
          setEnabled(next)
          api.kv.set(enabledKey, next)
          if (next && api.theme.has("gloop")) api.theme.set("gloop")
          if (!next && api.theme.selected === "gloop" && api.theme.has(previousTheme)) api.theme.set(previousTheme)
          api.ui.toast({
            variant: "info",
            message: next ? "Gloop is breathing." : "Gloop settled back into the bog.",
          })
        },
      },
    ],
  })

  api.slots.register({
    order: 900,
    slots: {
      app() {
        return (
          <Show when={enabled()}>
            <Membrane api={api} frozen={frozen} />
          </Show>
        )
      },
      app_bottom() {
        return (
          <Show when={enabled()}>
            <GloopSurface
              energy={sessionEnergy(api)}
              frozen={frozen}
              height={2}
              variant="lane"
              width="100%"
            />
          </Show>
        )
      },
      home_bottom() {
        return (
          <Show when={enabled()}>
            <HomeMark api={api} frozen={frozen} />
          </Show>
        )
      },
    },
  })

}

const plugin: TuiPluginModule & { id: string } = {
  id,
  tui,
}

export default plugin
