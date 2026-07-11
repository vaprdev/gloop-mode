# gloop mode

A breathing, flubbery, forest-green OpenCode mode built on OpenTUI.

The first experiment combines:

- `Flubber`-style soft-body breathing and wet highlights
- `Frogger`-style opposing horizontal lanes and chunky arcade rhythm
- Eddie EWI's `Gloopy Glorp` stereogram shimmer, acid yellow-green, and teal pond noise
- The transparent framebuffer restraint of Kit Langton's Liquid Crown OpenCode demo

No reference artwork or film/game assets are included.

## Cockpit

The cockpit is a deterministic fake session for visual development. It does not need an OpenCode server or model.

```sh
bun install
bun run cockpit
```

Use `1`, `2`, and `3` to inspect idle, thinking, and tool-call energy. Use arrow keys to cycle and `q` or `escape` to exit.

Freeze all animation for snapshots or reduced motion:

```sh
GLOOP_STATIC=1 bun run cockpit
```

## OpenCode Plugin

This package targets the experimental OpenCode TUI plugin API in OpenCode `1.17.18` or newer.

For local development, add the plugin file to `tui.json` using an absolute `file://` URL:

```jsonc
{
  "$schema": "https://opencode.ai/tui.json",
  "plugin": [
    "file:///absolute/path/to/gloop-mode/src/tui.tsx"
  ]
}
```

The plugin installs and selects `themes/gloop.json`, adds a transparent animated membrane over the app, adds a two-row Frogger lane, and exposes `/gloop` in the command palette. Disabling the mode restores the previously selected theme.

When the package is published, install it with:

```sh
opencode plugin @vaprdev/gloop-mode -g
```

## Development

```sh
bun test
bun run typecheck
```

The animation runs at 18 frames per second. Session state controls its energy: idle is a low breath, active work swells the membrane, and retry state produces a tighter pulse. Set `GLOOP_STATIC=1` when launching OpenCode to keep the composition but disable motion.

## Status

Experimental. The OpenCode TUI plugin API is still moving, and this repository intentionally pins the first known-compatible API surface.
A breathing, flubbery 90s-organic mode for OpenCode.
