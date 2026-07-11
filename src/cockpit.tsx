/** @jsxImportSource @opentui/solid */
import { For, createMemo, createSignal } from "solid-js"
import { render, useKeyboard, useRenderer, useTerminalDimensions } from "@opentui/solid"
import { GloopSurface } from "./gloop"

const stages = [
  {
    name: "IDLE",
    energy: 0.35,
    signal: 23,
    tool: "waiting in the reeds",
    transcript: ["You: shape the interface like living pond scum", "Root: the membrane is listening"],
  },
  {
    name: "THINKING",
    energy: 0.72,
    signal: 68,
    tool: "mapping the lily pads",
    transcript: ["You: make it breathe", "Root: sampling the current pond state", "... soft-body pass in progress"],
  },
  {
    name: "TOOL CALL",
    energy: 1,
    signal: 96,
    tool: "patch src/gloop.tsx",
    transcript: ["Root: the surface tension changed", "> patch  +42 -3", "> test   4 pads crossed"],
  },
] as const

const tasks = [
  ["x", "sample the pond"],
  ["x", "mix the flubber"],
  [">", "breathe through framebuffer"],
  [".", "cross the final lane"],
] as const

function meter(value: number, width = 18) {
  const active = Math.round((value / 100) * width)
  return "#".repeat(active) + ".".repeat(width - active)
}

export function Cockpit(props: { frozen?: boolean } = {}) {
  const renderer = useRenderer()
  const dimensions = useTerminalDimensions()
  const [index, setIndex] = createSignal(1)
  const stage = createMemo(() => stages[index()]!)
  const frozen = props.frozen ?? process.env.GLOOP_STATIC === "1"

  useKeyboard((key) => {
    if (key.name === "left") setIndex((value) => (value + stages.length - 1) % stages.length)
    if (key.name === "right") setIndex((value) => (value + 1) % stages.length)
    if (key.name === "1" || key.name === "2" || key.name === "3") setIndex(Number(key.name) - 1)
    if (key.name === "q" || key.name === "escape") renderer.destroy()
  })

  return (
    <box backgroundColor="#06140f" flexDirection="column" height="100%" width="100%">
      <GloopSurface
        energy={stage().energy}
        frozen={frozen}
        height="100%"
        left={0}
        position="absolute"
        top={0}
        variant="overlay"
        width="100%"
        zIndex={2_000}
      />

      <box border={["bottom"]} borderColor="#18503a" flexDirection="row" height={3} paddingLeft={2} paddingRight={2}>
        <text fg="#dfff63">
          <b>GLOOP LAB</b>
        </text>
        <text fg="#78927d"> / MOCK SESSION COCKPIT</text>
        <box flexGrow={1} />
        <text fg="#2dd6ad">{stage().name}</text>
      </box>

      <box flexDirection="row" flexGrow={1} gap={1} minHeight={0} padding={1}>
        <box
          border
          borderColor="#18503a"
          flexDirection="column"
          padding={1}
          width={dimensions().width >= 100 ? 28 : 23}
        >
          <text fg="#71f76b">
            <b>LILY PADS</b>
          </text>
          <box height={1} />
          <For each={tasks}>
            {(task) => (
              <text fg={task[0] === ">" ? "#dfff63" : task[0] === "x" ? "#2dd6ad" : "#78927d"}>
                {task[0]} {task[1]}
              </text>
            )}
          </For>
          <box flexGrow={1} />
          <text fg="#78927d">lane 4 is always dangerous</text>
        </box>

        <box border borderColor="#18503a" flexDirection="column" flexGrow={1} minWidth={24} padding={1}>
          <text fg="#71f76b">
            <b>TRANSCRIPT MARSH</b>
          </text>
          <box height={1} />
          <For each={stage().transcript}>
            {(line, lineIndex) => (
              <box paddingBottom={1}>
                <text fg={lineIndex() === 0 ? "#dce9bd" : line.startsWith(">") ? "#f0d85c" : "#71f76b"}>
                  {line}
                </text>
              </box>
            )}
          </For>
          <box flexGrow={1} />
          <text fg="#78927d">current motion: {stage().tool}</text>
        </box>

        <box
          border={dimensions().width >= 96}
          borderColor="#18503a"
          flexDirection="column"
          flexShrink={0}
          overflow="hidden"
          padding={dimensions().width >= 96 ? 1 : 0}
          visible={dimensions().width >= 96}
          width={dimensions().width >= 96 ? 28 : 0}
        >
          <text fg="#71f76b">
            <b>POND SIGNAL</b>
          </text>
          <box height={1} />
          <text fg="#78927d">surface tension</text>
          <text fg="#dfff63">{meter(stage().signal)}</text>
          <box height={1} />
          <text fg="#78927d">glorpamine</text>
          <text fg="#2dd6ad">{meter(Math.min(100, stage().signal + 11))}</text>
          <box height={1} />
          <text fg="#78927d">frog clearance</text>
          <text fg="#71f76b">{meter(74)}</text>
          <box flexGrow={1} />
          <text fg="#f0d85c">[1] idle  [2] think</text>
          <text fg="#f0d85c">[3] tool  [q] quit</text>
        </box>
      </box>

      <box alignItems="center" height={dimensions().height >= 30 ? 8 : 0} overflow="hidden" width="100%">
        <GloopSurface energy={stage().energy} frozen={frozen} height={7} variant="logo" width={48} />
      </box>
      <GloopSurface energy={stage().energy} frozen={frozen} height={2} variant="lane" width="100%" />
    </box>
  )
}

if (import.meta.main) {
  await render(() => <Cockpit />, {
    backgroundColor: "#06140f",
    exitOnCtrlC: true,
    maxFps: 18,
    targetFps: 18,
  })
}
