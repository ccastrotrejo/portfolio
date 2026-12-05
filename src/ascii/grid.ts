/**
 * A frame of ASCII cells, drawn the way the reference ASCII zoo draws them: solid
 * silhouettes become tiles of colour with a glyph on top, partly covered cells become
 * faint edge glyphs, limbs become line glyphs that follow their angle, and eyes are
 * single spot cells. Glyph texture is keyed to body coordinates so it rides along
 * with the animal.
 *
 * Approach adapted from Mukund Kapoor's ascii-chrome-theme (MIT, see
 * LICENSE-ascii-chrome-theme): github.com/Mukundkapoor26/ascii-chrome-theme
 *
 * World units: 1 = canvas height, y points down, origin at the canvas centre.
 * Body units (u forward, v to the right) are fractions of a pose's span.
 */
import type { AsciiConfig } from './config.ts'
import { TAU, clamp, hash3 } from './math.ts'

export type RGB = [number, number, number]

/**
 * What a sampled point is made of.
 * - scale: skin/feathers; a tile with a sparse-to-dense glyph by brightness
 * - dark: patches and tips; a tile with a dense, lighter glyph
 * - shimmer: like scale, but brightness rolls across it and it glints more
 * - glass: see-through fins; a faint tile with a full-colour glyph
 * - body: fuzzy bodies; a tile with a heavy glyph
 * - lit: lit from within; a deep tile of the colour with a bright glyph
 * - glow: light without substance; a bare glyph, no tile
 */
export type InkKind = 'scale' | 'dark' | 'shimmer' | 'glass' | 'body' | 'lit' | 'glow'

export interface Ink {
  color: RGB
  kind: InkKind
  /** Glyphs to use instead of the kind's own set. */
  glyphs: string | null
  /** Body-anchored texture coordinates; preset to the sample's (u, v). */
  au: number
  av: number
}

/** Classifies a point in body units; on a hit, call `ink()` and return true. */
export type Sampler = (u: number, v: number) => boolean

export interface Vec {
  x: number
  y: number
}

export interface Pose extends Vec {
  heading: number
  /** World units per body unit. */
  span: number
}

/** One rendered frame: per cell a glyph (' ' for none), a glyph colour and an optional tile colour. */
export interface CellFrame {
  cols: number
  rows: number
  glyphs: string[]
  /** Packed 0xRRGGBB per cell. */
  ink: number[]
  /** Packed 0xRRGGBB per cell, or -1 for no tile. */
  fill: number[]
}

const BACKGROUNDS: Record<AsciiConfig['theme'], RGB> = { dark: [0, 0, 0], light: [246, 243, 236] }
const DARK_GLYPHS = '#%@'
const BODY_GLYPHS = '8#@'
const LIT_GLYPHS = '.:*'
const GLOW_RAMP = '.:+*'
const EDGE_HEAVY = ':;'
const EDGE_LIGHT = ".',`"
const SPARKLES: RGB[] = [
  [255, 255, 255],
  [228, 246, 255],
  [200, 244, 255],
]
/** Centre first, then four sub-cell offsets (fractions of the cell). */
const SAMPLES = [0.5, 0.5, 0.25, 0.3, 0.75, 0.3, 0.25, 0.72, 0.75, 0.72]

const SOLID = 1
const SOFT = 2

export const backgroundOf = (theme: AsciiConfig['theme']): RGB => BACKGROUNDS[theme]

const pack = (r: number, g: number, b: number) =>
  (clamp(Math.round(r), 0, 255) << 16) | (clamp(Math.round(g), 0, 255) << 8) | clamp(Math.round(b), 0, 255)

/** Hue rotation as a colour matrix (the one CSS hue-rotate() uses). */
function hueMatrix(degrees: number) {
  const a = Math.cos((degrees * Math.PI) / 180)
  const s = Math.sin((degrees * Math.PI) / 180)
  return [
    0.213 + a * 0.787 - s * 0.213, 0.715 - a * 0.715 - s * 0.715, 0.072 - a * 0.072 + s * 0.928,
    0.213 - a * 0.213 + s * 0.143, 0.715 + a * 0.285 + s * 0.14, 0.072 - a * 0.072 - s * 0.283,
    0.213 - a * 0.213 - s * 0.787, 0.715 - a * 0.715 + s * 0.715, 0.072 + a * 0.928 + s * 0.072,
  ]
}

/** The line glyph closest to an angle. */
export function lineGlyph(angle: number) {
  let a = angle % Math.PI
  if (a < 0) a += Math.PI
  if (a < Math.PI / 8 || a >= (7 * Math.PI) / 8) return '-'
  if (a < (3 * Math.PI) / 8) return '\\'
  if (a < (5 * Math.PI) / 8) return '|'
  return '/'
}

/** Canvas width over height in world units. */
export function canvasAspect(config: AsciiConfig): number {
  return config.cols / (config.rows * config.cellAspect)
}

export class CellGrid {
  readonly cols: number
  readonly rows: number
  readonly aspect: number
  /** Cell size in world units. */
  readonly cellW: number
  readonly cellH: number
  /** The shared ink a sampler writes into; see `ink()`. */
  readonly ink: Ink = { color: [0, 0, 0], kind: 'scale', glyphs: null, au: 0, av: 0 }

  private flag: Uint8Array
  private glyph: string[]
  private inkColor: Int32Array
  private fillColor: Int32Array
  private background: RGB
  private hue: number[] | null
  private steps: number
  /** Extra fade for the shape being drawn; see `shape()`. */
  private shapeFade = 0
  private config: AsciiConfig
  /** Loop time, 0..1, for the instance being drawn. */
  t: number
  /** Where the instance being drawn sits; models draw around the origin and this moves them. */
  private offset: Vec = { x: 0, y: 0 }
  /** Extra fade for the instance being drawn. */
  private instanceFade = 0

  constructor(config: AsciiConfig, t: number) {
    this.config = config
    this.t = t
    this.cols = config.cols
    this.rows = config.rows
    this.aspect = canvasAspect(config)
    this.cellW = this.aspect / this.cols
    this.cellH = 1 / this.rows
    const n = this.cols * this.rows
    this.flag = new Uint8Array(n)
    this.glyph = Array.from({ length: n }, () => ' ')
    this.inkColor = new Int32Array(n)
    this.fillColor = new Int32Array(n).fill(-1)
    this.background = backgroundOf(config.theme)
    this.hue = config.hueShift % 360 === 0 ? null : hueMatrix(config.hueShift)
    // Glints re-roll about 2.4 times a second, a whole number of times per loop.
    this.steps = Math.max(1, Math.round((2.4 * config.frameCount) / config.fps))
  }

  /** Draw the following calls as one instance: shifted by `offset`, at loop time `t`, faded by `fade`. */
  setInstance(t: number, offset: Vec, fade: number) {
    this.t = t
    this.offset = offset
    this.instanceFade = fade
  }

  get theme() {
    return this.config.theme
  }

  /** Fill in the shared ink. Returns true, so a sampler can `return grid.paint(...)`. */
  paint(color: RGB, kind: InkKind = 'scale', glyphs: string | null = null): true {
    this.ink.color = color
    this.ink.kind = kind
    this.ink.glyphs = glyphs
    return true
  }

  toWorld(p: Pose, u: number, v: number): Vec {
    const c = Math.cos(p.heading)
    const s = Math.sin(p.heading)
    return { x: p.x + (u * c - v * s) * p.span, y: p.y + (u * s + v * c) * p.span }
  }

  /** Cell under a model-space point (before the instance offset). */
  private cellIndex(x: number, y: number) {
    const c = Math.floor((x + this.offset.x + this.aspect / 2) / this.cellW)
    const r = Math.floor((y + this.offset.y + 0.5) / this.cellH)
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return -1
    return r * this.cols + c
  }

  private turn([r, g, b]: RGB): RGB {
    const m = this.hue
    if (!m) return [r, g, b]
    return [m[0] * r + m[1] * g + m[2] * b, m[3] * r + m[4] * g + m[5] * b, m[6] * r + m[7] * g + m[8] * b]
  }

  /** Blend toward the background by f (0 colour → 1 background), after the global fade. */
  private fade(r: number, g: number, b: number, f: number) {
    const outer = this.config.fade + (1 - this.config.fade) * this.instanceFade
    const base = outer + (1 - outer) * this.shapeFade
    const k = clamp(base + (1 - base) * f, 0, 1)
    const [br, bg, bb] = this.background
    return pack(r + (br - r) * k, g + (bg - g) * k, b + (bb - b) * k)
  }

  /**
   * Rasterise a silhouette within `reach` (body units) of the pose. `light` scales
   * brightness, `tilt` shifts the shimmer roll, `fade` (0..1) sinks it toward the background.
   */
  shape(p: Pose, reach: number, sample: Sampler, { light = 1, tilt = 0, fade = 0 } = {}) {
    this.shapeFade = fade
    try {
      this.drawShape(p, reach, sample, light, tilt)
    } finally {
      this.shapeFade = 0
    }
  }

  private drawShape(pose: Pose, reach: number, sample: Sampler, light: number, tilt: number) {
    const p = { ...pose, x: pose.x + this.offset.x, y: pose.y + this.offset.y }
    const { cols, rows, cellW, cellH, aspect, ink, t } = this
    const { shimmer, sparkle, solidity } = this.config
    const hc = Math.cos(p.heading)
    const hs = Math.sin(p.heading)
    const R = reach * p.span
    const c0 = Math.max(0, Math.floor((p.x - R + aspect / 2) / cellW))
    const c1 = Math.min(cols - 1, Math.floor((p.x + R + aspect / 2) / cellW))
    const r0 = Math.max(0, Math.floor((p.y - R + 0.5) / cellH))
    const r1 = Math.min(rows - 1, Math.floor((p.y + R + 0.5) / cellH))

    const probe = (x: number, y: number) => {
      const dx = x - p.x
      const dy = y - p.y
      const u = (dx * hc + dy * hs) / p.span
      const v = (dy * hc - dx * hs) / p.span
      ink.glyphs = null
      ink.au = u
      ink.av = v
      return sample(u, v)
    }

    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const x = -aspect / 2 + c * cellW
        const y = -0.5 + r * cellH
        let hits = 0
        let center = false
        let color: RGB = [0, 0, 0]
        let kind: InkKind = 'scale'
        let glyphs: string | null = null
        let au = 0
        let av = 0
        for (let k = 0; k < SAMPLES.length; k += 2) {
          if (!probe(x + SAMPLES[k] * cellW, y + SAMPLES[k + 1] * cellH)) continue
          if (hits === 0) {
            color = ink.color
            kind = ink.kind
            glyphs = ink.glyphs
            au = ink.au
            av = ink.av
          }
          if (k === 0) center = true
          hits++
        }
        if (hits === 0) continue
        const coverage = hits / 5
        const i = r * cols + c
        const solid = center && coverage >= solidity - 1e-9
        if (!solid && this.flag[i] === SOLID) continue

        let [ir, ig, ib] = this.turn(color)
        let k = light * (1 + (hash3(c, r, Math.floor(t * 24)) - 0.5) * 0.06)
        if (solid && kind === 'shimmer') {
          k *= 1 - 0.4 * shimmer + shimmer * Math.sin(TAU * t + au * 9 + av * 6 + tilt + p.heading * 2)
        }
        ir *= k
        ig *= k
        ib *= k
        // Body-anchored key so each glyph rides along with the animal.
        const grain = cellW * 0.9
        const key = (hash3(Math.round((au * p.span) / grain), Math.round((av * p.span) / grain), 1) * 4294967295) >>> 0

        if (solid && kind === 'glow') {
          if (this.flag[i] === SOLID) continue
          const lum = (0.3 * ir + 0.59 * ig + 0.11 * ib) / 255
          const set = glyphs ?? GLOW_RAMP
          this.flag[i] = SOFT
          this.inkColor[i] = this.fade(ir, ig, ib, 0)
          this.glyph[i] = glyphs ? set[(key >>> 8) % set.length] : set[clamp(Math.floor(lum * set.length), 0, set.length - 1)]
          continue
        }

        if (!solid) {
          const set = coverage >= 0.5 ? EDGE_HEAVY : EDGE_LIGHT
          this.flag[i] = SOFT
          this.inkColor[i] = this.fade(ir, ig, ib, Math.min(1, 0.55 - 0.45 * coverage))
          this.glyph[i] = set[(key >>> 8) % set.length]
          continue
        }

        this.flag[i] = SOLID
        const roll = hash3(key, (Math.floor(t * this.steps + (key % 997) / 97) % this.steps), 7)
        const glint = SPARKLES[key % SPARKLES.length]

        if (kind === 'glass') {
          // See-through: the tile mostly lets the background through; the glyph carries the colour.
          const set = glyphs ?? this.config.ramp
          this.fillColor[i] = this.fade(ir, ig, ib, 0.62)
          this.inkColor[i] = roll < sparkle ? pack(...glint) : this.fade(ir, ig, ib, 0)
          this.glyph[i] = set[(key >>> 8) % set.length]
          continue
        }

        if (kind === 'lit') {
          // Glowing: the tile carries a deep version of the colour, the glyph a bright one.
          const set = glyphs ?? LIT_GLYPHS
          this.fillColor[i] = this.fade(ir * 0.58, ig * 0.58, ib * 0.58, 0)
          const lift = (v: number) => Math.min(255, v * 1.05 + 50)
          this.inkColor[i] = roll < sparkle ? pack(...glint) : this.fade(lift(ir), lift(ig), lift(ib), 0)
          this.glyph[i] = set[(key >>> 8) % set.length]
          continue
        }

        const fill = this.fade(ir, ig, ib, 0)
        this.fillColor[i] = fill
        const fr = fill >>> 16
        const fg = (fill >>> 8) & 255
        const fb = fill & 255
        if (kind === 'dark' || kind === 'body') {
          const set = glyphs ?? (kind === 'dark' ? DARK_GLYPHS : BODY_GLYPHS)
          this.glyph[i] = set[(key >>> 8) % set.length]
          this.inkColor[i] = kind === 'dark' ? pack(fr * 1.7 + 34, fg * 1.7 + 30, fb * 1.7 + 30) : pack(fr * 1.6 + 44, fg * 1.6 + 40, fb * 1.6 + 36)
          continue
        }
        const set = glyphs ?? this.config.ramp
        if (glyphs) {
          this.glyph[i] = set[(key >>> 8) % set.length]
        } else {
          // Sparse glyphs on bright skin, dense in shadow.
          const lum = (0.3 * fr + 0.59 * fg + 0.11 * fb) / 255
          const jitter = ((key >>> 4) % 3) - 1
          this.glyph[i] = set[clamp(Math.floor((1 - lum) * (set.length - 0.01)) + jitter, 0, set.length - 1)]
        }
        const glints = kind === 'shimmer' ? sparkle : sparkle / 3
        this.inkColor[i] = roll < glints ? pack(...glint) : pack(fr * 0.42, fg * 0.42, fb * 0.42)
      }
    }
  }

  /**
   * A line of angle-following glyphs from a to b, optionally ending in `tip`, faded
   * toward the background by `fade` (0..1). Never covers tiles.
   */
  line(a: Vec, b: Vec, color: RGB, tip?: string, fade = 0) {
    const packed = this.fade(...this.turn(color), fade)
    const glyph = lineGlyph(Math.atan2(b.y - a.y, b.x - a.x))
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (this.cellW * 0.5)))
    let last = -1
    for (let s = 1; s <= steps; s++) {
      const i = this.cellIndex(a.x + ((b.x - a.x) * s) / steps, a.y + ((b.y - a.y) * s) / steps)
      if (i < 0 || this.flag[i] === SOLID) continue
      this.flag[i] = SOFT
      this.inkColor[i] = packed
      this.glyph[i] = glyph
      last = i
    }
    if (tip && last >= 0) this.glyph[last] = tip
  }

  lineBody(p: Pose, u0: number, v0: number, u1: number, v1: number, color: RGB, tip?: string, fade = 0) {
    this.line(this.toWorld(p, u0, v0), this.toWorld(p, u1, v1), color, tip, fade)
  }

  /** A single bare glyph, faded by `fade` (0..1). Never covers tiles. */
  dot(at: Vec, glyph: string, color: RGB, fade = 0) {
    const i = this.cellIndex(at.x, at.y)
    if (i < 0 || this.flag[i] === SOLID) return
    this.flag[i] = SOFT
    this.inkColor[i] = this.fade(...this.turn(color), fade)
    this.glyph[i] = glyph
  }

  /** Exactly one solid cell: a tile of `fill` with `glyph` in `color`, over whatever is there. */
  spot(at: Vec, glyph: string, color: RGB, fill: RGB) {
    const i = this.cellIndex(at.x, at.y)
    if (i < 0) return
    this.flag[i] = SOLID
    this.fillColor[i] = this.fade(...this.turn(fill), 0)
    this.inkColor[i] = this.fade(...this.turn(color), 0)
    this.glyph[i] = glyph
  }

  frame(): CellFrame {
    return {
      cols: this.cols,
      rows: this.rows,
      glyphs: [...this.glyph],
      ink: Array.from(this.inkColor),
      fill: Array.from(this.fillColor),
    }
  }
}

/** A frame's glyphs as plain text, one line per row. */
export function frameText(frame: CellFrame): string {
  const lines: string[] = []
  for (let r = 0; r < frame.rows; r++) lines.push(frame.glyphs.slice(r * frame.cols, (r + 1) * frame.cols).join(''))
  return lines.join('\n')
}
