/**
 * The saved animation format (`src/ascii/<name>.json`) and its encoding. Glyphs stay
 * readable as plain text in `frames`; colours are a shared palette, and each frame's
 * glyph and tile colours are strings with one palette-index character per cell.
 */
import type { AsciiConfig } from './config.ts'
import { frameText, type CellFrame } from './grid.ts'

export interface AsciiStyle {
  /** Cell width in CSS px. */
  cellWidth: number
  /** Cell height over width. */
  cellAspect: number
  /** Glyph size as a fraction of cell height. */
  glyphScale: number
  fontFamily: string
  theme: AsciiConfig['theme']
  /** Background grid line strength; 0 hides it. */
  grid: number
}

export interface AsciiFrames {
  name: string
  fps: number
  cols: number
  rows: number
  /** Each frame's glyphs, rows joined with newlines. */
  frames: string[]
  style: AsciiStyle
  /** Colours as #rrggbb, indexed by `PALETTE_KEYS`. */
  palette: string[]
  /** Per frame, the glyph colour of each cell as a palette key (' ' for empty cells). */
  inks: string[]
  /** Per frame, the tile colour of each cell as a palette key (' ' for no tile). */
  fills: string[]
}

/** Printable characters that need no escaping in JSON. */
export const PALETTE_KEYS = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i))
  .filter((c) => c !== '"' && c !== '\\')
  .join('')

export function styleOf(config: AsciiConfig): AsciiStyle {
  const { cellWidth, cellAspect, glyphScale, fontFamily, theme, grid } = config
  return { cellWidth, cellAspect, glyphScale, fontFamily, theme, grid }
}

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`

function quantize(c: number, step: number) {
  const q = (v: number) => Math.min(255, Math.round(v / step) * step)
  return (q(c >>> 16) << 16) | (q((c >>> 8) & 255) << 8) | q(c & 255)
}

/** Packs frames into the saved format, coarsening colours until the palette fits its keys. */
export function encodeFrames(name: string, config: AsciiConfig, frames: CellFrame[]): AsciiFrames {
  const collect = (step: number) => {
    const colors = new Set<number>()
    for (const f of frames) {
      f.glyphs.forEach((g, i) => {
        if (g === ' ') return
        colors.add(quantize(f.ink[i], step))
        if (f.fill[i] >= 0) colors.add(quantize(f.fill[i], step))
      })
    }
    return [...colors]
  }
  let step = 4
  let palette = collect(step)
  while (palette.length > PALETTE_KEYS.length && step < 256) {
    step *= 2
    palette = collect(step)
  }
  palette = palette.slice(0, PALETTE_KEYS.length)
  const index = new Map(palette.map((c, i) => [c, PALETTE_KEYS[i]]))
  const key = (c: number) => index.get(quantize(c, step)) ?? PALETTE_KEYS[0]

  return {
    name,
    fps: config.fps,
    cols: config.cols,
    rows: config.rows,
    frames: frames.map(frameText),
    style: styleOf(config),
    palette: palette.map(hex),
    inks: frames.map((f) => f.glyphs.map((g, i) => (g === ' ' ? ' ' : key(f.ink[i]))).join('')),
    fills: frames.map((f) => f.glyphs.map((g, i) => (g === ' ' || f.fill[i] < 0 ? ' ' : key(f.fill[i]))).join('')),
  }
}

/** Unpacks one saved frame for painting. */
export function decodeFrame(data: AsciiFrames, index: number): CellFrame {
  const colors = new Map([...PALETTE_KEYS].map((k, i) => [k, i < data.palette.length ? parseInt(data.palette[i].slice(1), 16) : 0]))
  const glyphs = Array.from(data.frames[index].replaceAll('\n', ''))
  const inks = data.inks[index] ?? ''
  const fills = data.fills[index] ?? ''
  return {
    cols: data.cols,
    rows: data.rows,
    glyphs,
    ink: glyphs.map((_, i) => colors.get(inks[i]) ?? 0),
    fill: glyphs.map((_, i) => (fills[i] && fills[i] !== ' ' ? (colors.get(fills[i]) ?? -1) : -1)),
  }
}
