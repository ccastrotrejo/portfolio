/**
 * A green sea turtle seen from above: a teardrop carapace of amber scutes (a centre
 * row of five, four either side, a ring of marginals), a scaled head, long front
 * flippers that row in slow power strokes, and small rear flippers that steer. With
 * glide, it holds the flippers swept back between strokes.
 *
 * Adapted from Mukund Kapoor's ascii-chrome-theme (MIT, see
 * ../LICENSE-ascii-chrome-theme).
 */
import type { AsciiConfig } from '../config.ts'
import type { CellGrid, RGB } from '../grid.ts'
import { frac } from '../math.ts'
import { pathPose } from './path.ts'

const SCUTE: RGB = [186, 140, 70]
const SCUTE_LIGHT: RGB = [232, 190, 104]
const SEAM: RGB = [58, 44, 24]
const RIM: RGB = [134, 104, 58]
const SKIN: RGB = [128, 176, 140]
const SKIN_DARK: RGB = [52, 76, 64]
const EYE: RGB = [250, 250, 240]
const PUPIL: RGB = [16, 18, 16]

/** Flipper angles: fully forward and fully swept back (radians). */
const FORWARD = -0.35
const BACK = 1.1

function inEllipse(u: number, v: number, cu: number, cv: number, a: number, b: number) {
  const x = (u - cu) / a
  const y = (v - cv) / b
  return x * x + y * y <= 1
}

/** Distance from (px, py) to segment a → b, and how far along it (0–1) the nearest point is. */
function toSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const sx = bx - ax
  const sy = by - ay
  const t = Math.min(1, Math.max(0, ((px - ax) * sx + (py - ay) * sy) / (sx * sx + sy * sy || 1)))
  return { d: Math.hypot(px - ax - sx * t, py - ay - sy * t), t }
}

/**
 * Front flipper angle at loop time `t`. Each stroke starts swept back, recovers
 * forward over 40% of the active slot, then powers back; any glide holds it back.
 */
function strokeAngle(t: number, config: AsciiConfig) {
  const slot = frac(config.flapSpeed * t)
  const active = 1 - config.glide
  const p = slot < active ? slot / active : 1
  const raw = p < 0.4 ? BACK - (BACK - FORWARD) * (p / 0.4) : FORWARD + (BACK - FORWARD) * ((p - 0.4) / 0.6)
  const mid = (BACK + FORWARD) / 2
  return mid + (raw - mid) * (config.flapAmplitude / 0.78)
}

export function turtle(config: AsciiConfig, grid: CellGrid) {
  const S = config.bodyLength
  const width = config.bodyWidth
  const fins = config.finSize
  const a = strokeAngle(grid.t, config)
  const rearA = 0.6 + 0.25 * Math.sin(a * 2 + 1)
  const head = pathPose(config, grid.t, grid.aspect, S * 0.6)
  const pose = { x: head.position.x, y: head.position.y, heading: head.angle, span: S }
  const minW = (grid.cellW * 0.5) / S

  grid.shape(
    pose,
    Math.max(0.62, 0.2 + 0.45 * fins),
    (u, v) => {
      const av = Math.abs(v)
      // Head: rounded, with a mosaic of scales.
      if (inEllipse(u, av, 0.34, 0, 0.085, 0.065)) {
        return frac(u * 40) < 0.2 || frac(av * 40 + 0.5) < 0.2 ? grid.paint(SKIN_DARK, 'dark') : grid.paint(SKIN)
      }
      if (inEllipse(u, av, 0.26, 0, 0.06, 0.05)) return grid.paint(SKIN)
      // Carapace: a teardrop, broad in front.
      const cu = (u + 0.02) / 0.27
      const halfW = 0.2 * width * Math.sqrt(Math.max(0, 1 - cu * cu)) * (cu > 0 ? 1 : 0.85 + 0.15 * (1 + cu))
      if (av < halfW && Math.abs(cu) <= 1) {
        const r = av / Math.max(halfW, 1e-3)
        if (r > 0.86 || Math.abs(cu) > 0.9) return frac((cu + 1) * 6 + r) < 0.12 ? grid.paint(SEAM, 'dark') : grid.paint(RIM)
        // Centre row of five and a side row of four, separated by dark seams.
        const row = r < 0.32 ? 0 : 1
        const cell = frac(((cu + 0.9) / 1.8) * (row === 0 ? 5 : 4) + (row ? 0.15 : 0))
        if (Math.abs(r - 0.32) < 0.05 || cell < 0.08) return grid.paint(SEAM, 'dark')
        // Each scute is lighter toward its middle, with growth rings.
        const mid = 1 - Math.abs(cell - 0.5) * 2
        return grid.paint(mid > 0.55 ? SCUTE_LIGHT : SCUTE, frac(mid * 3) < 0.25 ? 'scale' : 'shimmer')
      }
      if (fins <= 0) return false
      // Front flippers: long, tapering blades that row.
      const len = 0.42 * fins
      const rootV = 0.13 * width
      const front = toSegment(u, av, 0.12, rootV, 0.12 - Math.sin(a) * len, rootV + 0.03 + Math.cos(a) * len)
      if (front.d < Math.max(minW, 0.065 * fins * (1 - front.t) ** 0.6 + 0.012)) {
        return front.t > 0.75 || frac(front.t * 6) < 0.15 ? grid.paint(SKIN_DARK, 'dark') : grid.paint(SKIN)
      }
      // Rear flippers: short paddles.
      const rearV = 0.1 * width
      const rear = toSegment(u, av, -0.2, rearV, -0.2 - Math.sin(rearA) * 0.14 * fins, rearV + Math.cos(rearA) * 0.14 * fins)
      return rear.d < Math.max(minW, 0.04 * fins * (1 - rear.t) + 0.012) && grid.paint(SKIN)
    },
    { light: 0.9 + 0.1 * Math.cos(a), tilt: a },
  )

  // Eyes on the bigger ones.
  if (S * 0.06 > grid.cellW) {
    for (const side of [-1, 1]) grid.spot(grid.toWorld(pose, 0.36, 0.045 * side), '●', EYE, PUPIL)
  }
}
