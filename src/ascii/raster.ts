/**
 * Turns a set of density shapes into a character grid. Shapes are signed-distance
 * primitives in world units (1 = canvas height, y points down, origin at center);
 * each cell is supersampled and its average density picks a glyph from the ramp.
 */
import type { AsciiConfig } from './config.ts'

export interface Vec {
  x: number
  y: number
}

export interface Bounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export interface Shape {
  bounds: Bounds
  /** Density 0..1 at a world point; callers only ask inside `bounds`. */
  density: (x: number, y: number) => number
}

const SAMPLES = 3

/** Darker toward the middle of a shape so bodies read as volume, not flat fill. */
function shade(depth: number, ink: number): number {
  return ink * (0.3 + 0.7 * Math.pow(Math.min(1, depth), 0.7))
}

/**
 * A segment from `a` to `b` whose radius goes from `ra` to `rb`: limbs, fins, spine
 * pieces. `ink` scales its density so translucent parts read lighter.
 */
export function taperedSegment(a: Vec, b: Vec, ra: number, rb: number, ink = 1): Shape | null {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSq = dx * dx + dy * dy
  const rMax = Math.max(ra, rb)
  if (rMax <= 0) return null
  return {
    bounds: {
      minX: Math.min(a.x, b.x) - rMax,
      minY: Math.min(a.y, b.y) - rMax,
      maxX: Math.max(a.x, b.x) + rMax,
      maxY: Math.max(a.y, b.y) + rMax,
    },
    density(x, y) {
      const h = lengthSq > 0 ? Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / lengthSq)) : 0
      const r = ra + (rb - ra) * h
      if (r <= 0) return 0
      const d = Math.hypot(x - (a.x + dx * h), y - (a.y + dy * h))
      return d < r ? shade(1 - d / r, ink) : 0
    },
  }
}

export function ellipse(center: Vec, rx: number, ry: number, ink = 1): Shape | null {
  if (rx <= 0 || ry <= 0) return null
  return {
    bounds: { minX: center.x - rx, minY: center.y - ry, maxX: center.x + rx, maxY: center.y + ry },
    density(x, y) {
      const k = Math.hypot((x - center.x) / rx, (y - center.y) / ry)
      return k < 1 ? shade(1 - k, ink) : 0
    },
  }
}

export function compact(shapes: (Shape | null)[]): Shape[] {
  return shapes.filter((shape): shape is Shape => shape !== null)
}

/** Places shapes built in a local frame at `position`, rotated by `angle` radians. */
export function place(shapes: Shape[], position: Vec, angle: number): Shape[] {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return shapes.map(({ bounds, density }) => {
    const corners = [
      [bounds.minX, bounds.minY],
      [bounds.maxX, bounds.minY],
      [bounds.minX, bounds.maxY],
      [bounds.maxX, bounds.maxY],
    ].map(([x, y]) => ({ x: position.x + x * cos - y * sin, y: position.y + x * sin + y * cos }))
    return {
      bounds: {
        minX: Math.min(...corners.map((c) => c.x)),
        minY: Math.min(...corners.map((c) => c.y)),
        maxX: Math.max(...corners.map((c) => c.x)),
        maxY: Math.max(...corners.map((c) => c.y)),
      },
      density(x, y) {
        const px = x - position.x
        const py = y - position.y
        return density(px * cos + py * sin, -px * sin + py * cos)
      },
    }
  })
}

/** Canvas width over height in world units, from the grid and the font's cell shape. */
export function canvasAspect(config: AsciiConfig): number {
  return (config.cols * config.charWidth) / (config.rows * config.lineHeight)
}

/** Rasterizes shapes into `rows` lines of `cols` glyphs, joined with newlines. */
export function rasterize(shapes: Shape[], config: AsciiConfig): string {
  const { cols, rows, threshold, invert } = config
  const glyphs = Array.from(config.ramp)
  const top = glyphs.length - 1
  const aspect = canvasAspect(config)
  const cellW = aspect / cols
  const cellH = 1 / rows
  const lines: string[] = []

  for (let row = 0; row < rows; row++) {
    let line = ''
    const y0 = -0.5 + row * cellH
    for (let col = 0; col < cols; col++) {
      const x0 = -aspect / 2 + col * cellW
      const near = shapes.filter(
        ({ bounds }) =>
          bounds.maxX >= x0 && bounds.minX <= x0 + cellW && bounds.maxY >= y0 && bounds.minY <= y0 + cellH,
      )
      let sum = 0
      if (near.length) {
        for (let sy = 0; sy < SAMPLES; sy++) {
          const y = y0 + ((sy + 0.5) / SAMPLES) * cellH
          for (let sx = 0; sx < SAMPLES; sx++) {
            const x = x0 + ((sx + 0.5) / SAMPLES) * cellW
            let value = 0
            for (const shape of near) value = Math.max(value, shape.density(x, y))
            sum += value
          }
        }
      }
      const density = sum / (SAMPLES * SAMPLES)
      const value = invert ? 1 - density : density
      line +=
        value <= threshold
          ? glyphs[0]
          : glyphs[Math.min(top, 1 + Math.floor(((value - threshold) / (1 - threshold)) * top))]
    }
    lines.push(line)
  }
  return lines.join('\n')
}
