/**
 * A barn swallow seen from above: glossy steel-blue back, rust forehead, scythe
 * wings that fold in on each beat and sweep back while gliding, and a forked tail
 * with two streamers.
 *
 * Silhouette adapted from Mukund Kapoor's ascii-chrome-theme (MIT, see
 * ../LICENSE-ascii-chrome-theme).
 */
import type { AsciiConfig } from '../config.ts'
import type { CellGrid, RGB } from '../grid.ts'
import { TAU, frac } from '../math.ts'
import { pathPose } from './path.ts'

const BACK: RGB = [78, 132, 240]
const WING: RGB = [52, 78, 168]
const TIP: RGB = [30, 40, 100]
const RUST: RGB = [214, 96, 52]
const CREAM: RGB = [236, 220, 196]

function inEllipse(u: number, v: number, cu: number, cv: number, a: number, b: number) {
  const x = (u - cu) / a
  const y = (v - cv) / b
  return x * x + y * y <= 1
}

/**
 * Wing state at loop time `t`: each beat flaps in the first `1 - glide` of its slot
 * and holds the wings open for the rest. `open` is 1 spread → lower folded in;
 * `gliding` eases 0 → 1 → 0 across the hold so nothing jumps.
 */
function wingState(t: number, config: AsciiConfig) {
  const u = frac(config.flapSpeed * t)
  const beat = 1 - config.glide
  if (u < beat) {
    const fold = 0.5 - 0.5 * Math.cos((TAU * u) / beat)
    return { open: 1 - config.flapAmplitude * fold, gliding: 0 }
  }
  return { open: 1, gliding: Math.sin((Math.PI * (u - beat)) / config.glide) }
}

export function bird(config: AsciiConfig, grid: CellGrid) {
  const S = config.bodyLength
  const width = config.bodyWidth
  const tail = config.tailSize
  const { open, gliding } = wingState(grid.t, config)
  const head = pathPose(config, grid.t, grid.aspect, S * 0.6 * config.wingSpan)
  const pose = { x: head.position.x, y: head.position.y, heading: head.angle, span: S }
  // Wings sweep further back when gliding or raised.
  const sweep = 0.5 + 0.45 * gliding + 0.25 * (1 - open)
  const reach = 0.52 * config.wingSpan
  const minW = (grid.cellW * 0.45) / S

  // Tail streamers.
  for (const side of [-1, 1]) grid.lineBody(pose, -0.2, 0.03 * side, -0.2 - 0.28 * tail, (0.03 + 0.07 * tail) * side, TIP)

  grid.shape(
    pose,
    Math.max(0.62, reach + 0.1),
    (u, v) => {
      const av = Math.abs(v)
      // Head with a rust forehead, then a glossy back.
      if (inEllipse(u, av, 0.14, 0, 0.055, Math.max(0.045 * width, minW))) {
        return u > 0.17 ? grid.paint(RUST) : grid.paint(BACK, 'shimmer')
      }
      if (inEllipse(u, av, 0.01, 0, 0.14, Math.max(0.055 * width, minW))) return grid.paint(BACK, 'shimmer')
      // Forked tail: a short fan splitting into a V.
      if (tail > 0 && u < -0.1 && u > -0.1 - 0.17 * tail) {
        const w = (0.035 + 0.25 * (-0.1 - u)) * width
        const notch = 0.6 * (-0.13 - u)
        if (av < w && av > notch) return grid.paint(WING, 'dark')
      }
      // Wings: scythe-shaped, unfolded across by how open they are.
      if (av < 0.04 * width) return false
      const vw = av / open
      if (vw > reach) return false
      const q = (vw - 0.04 * width) / (reach - 0.04 * width)
      const lead = 0.07 - sweep * 0.42 * Math.pow(q, 1.5)
      const chord = 0.13 * Math.pow(1 - q, 0.65) + 0.012
      if (u > lead || u < lead - chord) return false
      // Pale band of coverts near the body, dark primaries at the tip.
      if (q > 0.62) return grid.paint(TIP, 'dark')
      if (u > lead - chord * 0.35 && q < 0.4) return grid.paint(BACK, 'shimmer')
      return grid.paint(WING)
    },
    { light: 0.75 + 0.25 * open, tilt: open * 2 },
  )

  // A glint of an eye on the bigger ones.
  if (S * 0.05 > grid.cellW) {
    for (const side of [-1, 1]) grid.spot(grid.toWorld(pose, 0.155, 0.035 * side * width), '●', CREAM, TIP)
  }
}
