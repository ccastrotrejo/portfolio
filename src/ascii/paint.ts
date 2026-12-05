/** Paints a cell frame onto a 2D canvas: background, faint cell grid, tiles, then glyphs. */
import type { AsciiStyle } from './format.ts'
import { backgroundOf, type CellFrame } from './grid.ts'

const GRID_LINES: Record<AsciiStyle['theme'], [number, number, number, number]> = {
  dark: [255, 255, 255, 0.055],
  light: [30, 34, 60, 0.07],
}

const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`

export function cellSize(style: AsciiStyle) {
  return { cw: style.cellWidth, ch: style.cellWidth * style.cellAspect }
}

/** Canvas size in CSS px for a grid of `cols` × `rows` cells. */
export function canvasSize(style: AsciiStyle, cols: number, rows: number) {
  const { cw, ch } = cellSize(style)
  return { width: Math.round(cols * cw), height: Math.round(rows * ch) }
}

/** Paints `frame` into `ctx`, which must already be sized by `canvasSize` × `dpr`. */
export function paintFrame(ctx: CanvasRenderingContext2D, frame: CellFrame, style: AsciiStyle, dpr: number) {
  const { cw, ch } = cellSize(style)
  const { width, height } = canvasSize(style, frame.cols, frame.rows)

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  const [br, bg, bb] = backgroundOf(style.theme)
  ctx.fillStyle = `rgb(${br},${bg},${bb})`
  ctx.fillRect(0, 0, width * dpr, height * dpr)

  if (style.grid > 0) {
    const [r, g, b, a] = GRID_LINES[style.theme]
    ctx.strokeStyle = `rgba(${r},${g},${b},${Math.min(1, a * style.grid).toFixed(3)})`
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let c = 0; c <= frame.cols; c++) {
      const x = Math.round(c * cw * dpr) + 0.5
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height * dpr)
    }
    for (let r = 0; r <= frame.rows; r++) {
      const y = Math.round(r * ch * dpr) + 0.5
      ctx.moveTo(0, y)
      ctx.lineTo(width * dpr, y)
    }
    ctx.stroke()
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.font = `600 ${Math.round(ch * style.glyphScale)}px ${style.fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let i = 0; i < frame.glyphs.length; i++) {
    const glyph = frame.glyphs[i]
    if (glyph === ' ') continue
    const x = (i % frame.cols) * cw
    const y = Math.floor(i / frame.cols) * ch
    if (frame.fill[i] >= 0) {
      ctx.fillStyle = css(frame.fill[i])
      ctx.fillRect(x + 1, y + 1, cw - 1, ch - 1)
    }
    ctx.fillStyle = css(frame.ink[i])
    ctx.fillText(glyph, x + cw / 2, y + ch / 2 + 1)
  }
}
