/**
 * A blue morpho seen from above. Each wing lobe (fore, hind) is a fan in polar
 * coordinates around its root on the body, so an outline is a radius per angle and
 * the paint gets a point in lobe space (t across the fan, r from root to margin).
 * Raised wings foreshorten across the body: the sampler unfolds v by how open the
 * wings are before testing the outline, and that one division is the flap.
 *
 * Adapted from Mukund Kapoor's ascii-chrome-theme (MIT, see
 * ../LICENSE-ascii-chrome-theme).
 */
import type { AsciiConfig } from '../config.ts'
import type { CellGrid, RGB } from '../grid.ts'
import { TAU, frac } from '../math.ts'
import { beatAt } from './beat.ts'
import { pathPose } from './path.ts'

interface Lobe {
  /** Angle range in radians: 0 points straight out sideways, positive sweeps toward the head. */
  from: number
  to: number
  /** Longest radius, as a fraction of span. */
  reach: number
  /** Where across [from, to] (0–1) the reach peaks. */
  peak: number
  /** <1 gives a blunt, rounded fan; >1 a pointed one. */
  round: number
  /** Depth of a scalloped margin; 0 for a smooth edge. */
  scallop: number
}

const FORE: Lobe = { from: -0.3, to: 1.0, reach: 0.56, peak: 0.55, round: 0.5, scallop: 0 }
const HIND: Lobe = { from: -1.45, to: 0.15, reach: 0.44, peak: 0.48, round: 0.42, scallop: 0.04 }
const FORE_ROOT = 0.06
const HIND_ROOT = -0.02
const BODY: RGB = [30, 30, 42]
const FEELER_DARK: RGB = [150, 160, 200]
const FEELER_LIGHT: RGB = [42, 42, 59]

function lobeReach(l: Lobe, t: number) {
  if (t <= 0 || t >= 1) return 0
  const s = t < l.peak ? (t / l.peak) * 0.5 : 0.5 + ((t - l.peak) / (1 - l.peak)) * 0.5
  const R = l.reach * Math.pow(Math.sin(Math.PI * s), l.round)
  return l.scallop ? R * (1 - l.scallop * (0.5 + 0.5 * Math.cos(t * Math.PI * 14))) : R
}

/** Body half-width at u (+ toward the head): round head, thorax, tapering abdomen. */
function bodyHalfWidth(u: number) {
  if (u > 0.17 || u < -0.32) return 0
  if (u > 0.11) return Math.sqrt(Math.max(0, 0.03 * 0.03 - (u - 0.14) ** 2))
  if (u > -0.04) return 0.034
  return 0.03 * (1 - 0.6 * ((-0.04 - u) / 0.28))
}

/** Where a point falls in a lobe (t across, r root → margin), or null outside it. */
function inLobe(l: Lobe, du: number, vw: number, scale: number) {
  const t = (Math.atan2(du, vw) - l.from) / (l.to - l.from)
  const R = lobeReach(l, t) * scale
  const r = Math.hypot(du, vw)
  return r > R ? null : { t, r: r / R }
}

export function butterfly(config: AsciiConfig, grid: CellGrid) {
  const S = config.bodyLength
  const beat = beatAt(grid.t, config)
  // How flat the wings look from above: 1 spread open → near 0 raised together.
  const open = Math.max(0.08, 1 - (config.flapAmplitude / 0.8) * 0.92 * beat.stroke)
  const head = pathPose(config, grid.t, grid.aspect, S * 0.6 * config.wingSpan)
  // The body yaws a touch with each beat.
  const yaw = 0.06 * Math.sin(TAU * beat.slot) * (1 - beat.holding)
  const pose = { x: head.position.x, y: head.position.y, heading: head.angle + yaw, span: S }
  const minBody = (grid.cellW * 0.4) / S
  const scale = config.wingSpan

  grid.shape(
    pose,
    0.75 * Math.max(1, scale),
    (u, v) => {
      const av = Math.abs(v)
      const bw = bodyHalfWidth(u) * config.bodyWidth
      if (bw > 0 && av <= Math.max(bw, minBody)) return grid.paint(BODY, 'body')
      const vw = av / open
      const fore = inLobe(FORE, u - FORE_ROOT, vw, scale)
      const hit = fore ?? inLobe(HIND, u - HIND_ROOT, vw, scale)
      if (!hit) return false
      const { t, r } = hit
      // Black margin with white spots on the forewing, dark roots and leading edge, shimmering blue.
      if (r > 0.86) {
        if (fore && r < 0.95 && Math.abs(frac(t * 5) - 0.5) < 0.14) return grid.paint([236, 240, 255], 'scale', 'o*')
        return grid.paint([22, 28, 62], 'dark')
      }
      if (r < 0.08 || (fore && t > 0.9)) return grid.paint([26, 44, 110], 'dark')
      return grid.paint([50 + 70 * r, 135 + 60 * r, 255], 'shimmer')
    },
    { light: 0.6 + 0.4 * open, tilt: open * 3 },
  )

  // Feelers with clubbed tips.
  const sway = 0.012 * Math.sin(TAU * grid.t)
  const feeler = grid.theme === 'light' ? FEELER_LIGHT : FEELER_DARK
  for (const side of [-1, 1]) {
    grid.lineBody(pose, 0.16, 0.012 * side, 0.37 + sway, (0.12 + sway) * side, feeler, S > 12 * grid.cellW ? 'o' : undefined)
  }
}
