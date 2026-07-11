/** @jsxImportSource @opentui/solid */
import {
  FrameBufferRenderable,
  type OptimizedBuffer,
  type RenderContext,
  type RenderableOptions,
} from "@opentui/core"
import { extend } from "@opentui/solid"

export type GloopVariant = "overlay" | "lane" | "logo"

type Rgb = readonly [number, number, number]

type GloopOptions = RenderableOptions<FrameBufferRenderable> & {
  energy?: number
  frozen?: boolean
  variant?: GloopVariant
}

export type GloopSample = {
  density: number
  highlight: number
  lagoon: number
}

const PERIOD = 8_000
const SPACE = 0x20
const LIGHT_SHADE = 0x2591
const MEDIUM_SHADE = 0x2592
const DARK_SHADE = 0x2593
const FULL_BLOCK = 0x2588
const TOP_HALF = 0x2580
const BOTTOM_HALF = 0x2584

const palette = {
  peat: [6, 20, 15] as Rgb,
  shadow: [12, 66, 42] as Rgb,
  body: [59, 201, 95] as Rgb,
  flubber: [113, 247, 107] as Rgb,
  acid: [223, 255, 99] as Rgb,
  lagoon: [45, 214, 173] as Rgb,
  spore: [240, 216, 92] as Rgb,
}

const logo = [
  "  GGG  L      OOO   OOO  PPP  ",
  " G     L     O   O O   O P  P ",
  " G  GG L     O   O O   O PPP  ",
  " G   G L     O   O O   O P    ",
  "  GGG  LLLLL  OOO   OOO  P    ",
]

function clamp(value: number) {
  return Math.max(0, Math.min(1, value))
}

function fract(value: number) {
  return value - Math.floor(value)
}

function noise(x: number, y: number) {
  return fract(Math.sin(x * 12.9898 + y * 78.233) * 43_758.5453)
}

function smooth(value: number) {
  const x = clamp(value)
  return x * x * (3 - 2 * x)
}

export function sampleGloop(x: number, y: number, width: number, height: number, time: number, energy = 0.5) {
  const localTime = time % PERIOD
  const t = (localTime / PERIOD) * Math.PI * 2
  const pulse = 0.5 + 0.5 * Math.sin(t)
  const force = 0.55 + clamp(energy) * 0.9
  const top =
    0.2 +
    force +
    Math.sin(x * 0.17 + t) * 0.55 +
    Math.sin(x * 0.043 - t * 2) * 0.75 +
    pulse * 0.45
  const bottom =
    0.1 +
    force * 0.65 +
    Math.sin(x * 0.12 - t) * 0.45 +
    Math.sin(x * 0.031 + t * 2) * 0.5
  const left = 0.15 + force * 0.3 + Math.sin(y * 0.43 - t) * 0.35
  const right = 0.15 + force * 0.3 + Math.sin(y * 0.37 + t) * 0.35
  const edgeDepth = Math.max(top - y, y - (height - 1 - bottom), left - x, x - (width - 1 - right))
  let density = smooth(edgeDepth + 0.72)

  for (let index = 0; index < 3; index++) {
    const direction = index % 2 === 0 ? 1 : -1
    const centerX = fract(index * 0.31 + (localTime / PERIOD) * direction) * (width + 12) - 6
    const centerY = height * (0.24 + index * 0.24) + Math.sin(t * direction + index * 1.7) * 1.4
    const radius = 0.7 + index * 0.22 + pulse * 0.35
    const ring = Math.abs(Math.hypot((x - centerX) * 0.55, y - centerY) - radius)
    density = Math.max(density, smooth((0.48 - ring) * 2.4) * (0.25 + clamp(energy) * 0.4))
  }

  const lane = Math.sin(x * 0.71 + t * (y % 2 === 0 ? 2 : -2) + y * 2.1)
  const grain = noise(x, y)
  const spores = lane > 0.94 && grain > 0.82 ? 0.22 + clamp(energy) * 0.18 : 0
  density = Math.max(density, spores)

  return {
    density: clamp(density),
    highlight: clamp((0.5 + 0.5 * Math.sin(x * 0.47 - y * 0.91 + t * 2)) * density),
    lagoon: clamp((0.5 + 0.5 * Math.sin(x * 0.11 + y * 1.7 - t)) * density),
  } satisfies GloopSample
}

function mix(a: Rgb, b: Rgb, amount: number): Rgb {
  const t = clamp(amount)
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ]
}

function writeColor(buffer: Uint16Array, index: number, color: Rgb, alpha = 255) {
  const offset = index * 4
  buffer[offset] = color[0]
  buffer[offset + 1] = color[1]
  buffer[offset + 2] = color[2]
  buffer[offset + 3] = alpha
}

function clearColor(buffer: Uint16Array, index: number) {
  const offset = index * 4
  buffer[offset] = 0
  buffer[offset + 1] = 0
  buffer[offset + 2] = 0
  buffer[offset + 3] = 0
}

function charFor(density: number, phase: number) {
  if (density < 0.12) return SPACE
  if (density < 0.28) return LIGHT_SHADE
  if (density < 0.48) return phase > 0.5 ? TOP_HALF : BOTTOM_HALF
  if (density < 0.68) return MEDIUM_SHADE
  if (density < 0.86) return DARK_SHADE
  return FULL_BLOCK
}

class GloopPainter {
  energy = 0.5
  elapsed = 0
  variant: GloopVariant = "overlay"

  render(frameBuffer: OptimizedBuffer, deltaTime: number, frozen: boolean) {
    if (!frozen) this.elapsed += deltaTime
    if (this.variant === "logo") {
      this.drawLogo(frameBuffer)
      return
    }
    if (this.variant === "lane") {
      this.drawLane(frameBuffer)
      return
    }
    this.drawOverlay(frameBuffer)
  }

  private reset(frameBuffer: OptimizedBuffer, opaque = false) {
    const buffers = frameBuffer.buffers
    buffers.char.fill(SPACE)
    buffers.fg.fill(0)
    buffers.bg.fill(0)
    buffers.attributes.fill(0)
    if (!opaque) return
    for (let index = 0; index < frameBuffer.width * frameBuffer.height; index++) {
      writeColor(buffers.fg, index, palette.peat)
      writeColor(buffers.bg, index, palette.peat)
    }
  }

  private drawOverlay(frameBuffer: OptimizedBuffer) {
    this.reset(frameBuffer)
    const buffers = frameBuffer.buffers
    const phase = this.elapsed / PERIOD

    for (let y = 0; y < frameBuffer.height; y++) {
      for (let x = 0; x < frameBuffer.width; x++) {
        const sample = sampleGloop(x, y, frameBuffer.width, frameBuffer.height, this.elapsed, this.energy)
        if (sample.density < 0.12) continue
        const index = y * frameBuffer.width + x
        const base = mix(palette.shadow, palette.body, sample.density)
        const wet = mix(base, palette.lagoon, sample.lagoon * 0.34)
        const color = mix(wet, sample.highlight > 0.78 ? palette.acid : palette.flubber, sample.highlight * 0.72)
        buffers.char[index] = charFor(sample.density, phase)
        writeColor(buffers.fg, index, color)
        writeColor(buffers.bg, index, palette.shadow, Math.round(sample.density * 72))
      }
    }
  }

  private drawLane(frameBuffer: OptimizedBuffer) {
    this.reset(frameBuffer, true)
    const buffers = frameBuffer.buffers
    const offset = Math.floor(this.elapsed / 130)

    for (let y = 0; y < frameBuffer.height; y++) {
      const reverse = y % 2 === 1
      for (let x = 0; x < frameBuffer.width; x++) {
        const index = y * frameBuffer.width + x
        const laneX = reverse ? x - offset : x + offset
        const segment = ((laneX % 17) + 17) % 17
        const frog = ((laneX % 43) + 43) % 43
        const active = segment < 7
        buffers.char[index] = frog < 3 ? (frog === 1 ? 0x40 : 0x3c + frog) : active ? FULL_BLOCK : MEDIUM_SHADE
        writeColor(
          buffers.fg,
          index,
          frog < 3 ? palette.acid : active ? (reverse ? palette.lagoon : palette.flubber) : palette.shadow,
        )
      }
    }
  }

  private drawLogo(frameBuffer: OptimizedBuffer) {
    this.reset(frameBuffer, true)
    const buffers = frameBuffer.buffers
    const phase = (this.elapsed / PERIOD) * Math.PI * 2

    for (let y = 0; y < frameBuffer.height; y++) {
      for (let x = 0; x < frameBuffer.width; x++) {
        const index = y * frameBuffer.width + x
        const ripple = 0.5 + 0.5 * Math.sin(x * 0.55 + y * 1.9 - phase * (y % 2 === 0 ? 2 : -2.4))
        if (ripple < 0.82) continue
        buffers.char[index] = ripple > 0.94 ? DARK_SHADE : LIGHT_SHADE
        writeColor(buffers.fg, index, mix(palette.shadow, palette.lagoon, ripple * 0.5))
      }
    }

    const logoWidth = Math.max(...logo.map((line) => line.length))
    const startY = Math.max(0, Math.floor((frameBuffer.height - logo.length - 1) / 2))
    for (let y = 0; y < logo.length; y++) {
      const wobble = Math.round(Math.sin(phase + y * 0.9) * (0.45 + this.energy * 0.55))
      const startX = Math.max(0, Math.floor((frameBuffer.width - logoWidth) / 2) + wobble)
      for (let x = 0; x < logo[y]!.length && startX + x < frameBuffer.width; x++) {
        const code = logo[y]!.charCodeAt(x)
        if (code === SPACE) continue
        const index = (startY + y) * frameBuffer.width + startX + x
        buffers.char[index] = code
        writeColor(buffers.fg, index, y % 2 === 0 ? palette.acid : palette.flubber)
        writeColor(buffers.bg, index, palette.shadow)
      }
    }

    const subtitle = "BREATHE DEEP // CROSS THE BOG"
    const subtitleY = Math.min(frameBuffer.height - 1, startY + logo.length + 1)
    const subtitleX = Math.max(0, Math.floor((frameBuffer.width - subtitle.length) / 2))
    for (let x = 0; x < subtitle.length && subtitleX + x < frameBuffer.width; x++) {
      const index = subtitleY * frameBuffer.width + subtitleX + x
      buffers.char[index] = subtitle.charCodeAt(x)
      writeColor(buffers.fg, index, x % 5 === 0 ? palette.spore : palette.lagoon)
    }
  }
}

export class GloopRenderable extends FrameBufferRenderable {
  private _frozen = false
  private painter = new GloopPainter()

  constructor(ctx: RenderContext, options: GloopOptions = {}) {
    const width = typeof options.width === "number" ? options.width : 1
    const height = typeof options.height === "number" ? options.height : 1
    super(ctx, { ...options, width, height, live: options.live ?? true, respectAlpha: true })
    if (options.width !== undefined && typeof options.width !== "number") this.width = options.width
    if (options.height !== undefined && typeof options.height !== "number") this.height = options.height
    this.energy = options.energy ?? 0.5
    this.frozen = options.frozen ?? false
    this.variant = options.variant ?? "overlay"
  }

  set energy(value: number) {
    const next = clamp(value)
    if (next === this.painter.energy) return
    this.painter.energy = next
    this.requestRender()
  }

  set frozen(value: boolean) {
    if (value === this._frozen) return
    this._frozen = value
    this.live = !value
    this.requestRender()
  }

  set variant(value: GloopVariant) {
    if (value === this.painter.variant) return
    this.painter.variant = value
    this.requestRender()
  }

  protected override renderSelf(buffer: OptimizedBuffer, deltaTime = 0) {
    if (!this.visible || this.isDestroyed) return
    this.painter.render(this.frameBuffer, deltaTime, this._frozen)
    if (this.painter.variant === "overlay") this.maskOccupiedCells(buffer)
    super.renderSelf(buffer)
  }

  private maskOccupiedCells(buffer: OptimizedBuffer) {
    const source = this.frameBuffer.buffers
    const destination = buffer.buffers.char
    for (let y = 0; y < this.frameBuffer.height; y++) {
      const destinationY = this.y + y
      if (destinationY < 0 || destinationY >= buffer.height) continue
      for (let x = 0; x < this.frameBuffer.width; x++) {
        const destinationX = this.x + x
        if (destinationX < 0 || destinationX >= buffer.width) continue
        const destinationIndex = destinationY * buffer.width + destinationX
        const occupied =
          destination[destinationIndex] !== SPACE ||
          (destinationX > 0 && destination[destinationIndex - 1] !== SPACE) ||
          (destinationX + 1 < buffer.width && destination[destinationIndex + 1] !== SPACE)
        if (!occupied) continue
        const index = y * this.frameBuffer.width + x
        source.char[index] = SPACE
        source.attributes[index] = 0
        clearColor(source.fg, index)
        clearColor(source.bg, index)
      }
    }
  }
}

declare module "@opentui/solid" {
  interface OpenTUIComponents {
    gloop_surface: typeof GloopRenderable
  }
}

extend({ gloop_surface: GloopRenderable })

export function GloopSurface(props: {
  energy?: number
  frozen?: boolean
  height: number | `${number}%`
  left?: number
  position?: "absolute" | "relative" | "static"
  top?: number
  variant?: GloopVariant
  width: number | `${number}%`
  zIndex?: number
}) {
  return (
    <gloop_surface
      energy={props.energy ?? 0.5}
      frozen={props.frozen ?? false}
      height={props.height}
      left={props.left}
      live={props.frozen !== true}
      position={props.position}
      top={props.top}
      variant={props.variant ?? "overlay"}
      width={props.width}
      zIndex={props.zIndex}
    />
  )
}
