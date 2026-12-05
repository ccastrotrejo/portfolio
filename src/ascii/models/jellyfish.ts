/**
 * A moon jelly seen side-on, drifting bell first. The bell is lit from within and
 * squeezes narrower and longer on each pulse, flashing brighter as it does; a soft
 * halo spills into the water. Hair-thin tentacles and frilly oral arms trail behind,
 * swaying in a travelling wave.
 *
 * Adapted from Mukund Kapoor's ascii-chrome-theme (MIT, see
 * ../LICENSE-ascii-chrome-theme).
 */
import type { AsciiConfig } from '../config.ts'
import type { CellGrid, RGB } from '../grid.ts'
import { TAU, clamp, frac, hash3 } from '../math.ts'
import { beatAt } from './beat.ts'
import { pathPose } from './path.ts'

const CROWN: RGB = [255, 168, 230]
const BODY: RGB = [232, 56, 182]
const RIM: RGB = [255, 200, 240]
const LOBES: RGB = [255, 214, 244]
const DOTS: RGB = [255, 240, 250]
const FRILL: RGB = [255, 214, 240]
const CORE: RGB = [204, 56, 172]
const TENTACLE: RGB = [232, 100, 204]
const FRILLS = '{}~§'

const mix = (a: RGB, b: RGB, f: number): RGB => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]

export function jellyfish(config: AsciiConfig, grid: CellGrid) {
  const S = config.bodyLength
  const beat = beatAt(grid.t, config)
  const sq = beat.stroke * (config.flapAmplitude / 0.8)
  const flash = beat.stroke
  const len = config.tailSize
  const sway = config.waveAmplitude / 0.06
  const wave = TAU * config.waveCycles * grid.t
  const head = pathPose(config, grid.t, grid.aspect, S * (0.4 + 1.5 * len))
  const pose = { x: head.position.x, y: head.position.y, heading: head.angle, span: S }
  const a = 0.32 * (1 + 0.14 * sq)
  const b = 0.3 * (1 - 0.2 * sq) * config.bodyWidth
  const u0 = -0.04

  // Hair-thin tentacles: faint threads rooted toward the middle of the rim.
  for (let n = 0; n < 8; n++) {
    const v0 = (n / 7 - 0.5) * 2 * b * 0.6
    let pu = u0 - 0.02
    let pv = v0
    const segs = 14
    const length = 1.5 * len * (0.75 + 0.35 * hash3(1, n, 4))
    for (let i = 1; i <= segs; i++) {
      const f = i / segs
      const u = u0 - 0.02 - f * length * (1 - 0.12 * sq)
      const v = v0 * (1 - 0.3 * f) + 0.04 * sway * Math.sin(wave - f * 3.5 + n * 1.3) * f
      grid.lineBody(pose, pu, pv, u, v, TENTACLE, undefined, Math.min(0.95, 0.45 + 0.35 * f))
      pu = u
      pv = v
    }
  }

  // Oral arms: frilly ribbons that twist as they trail, bright ruffled edges around a dim core.
  for (let n = 0; n < 4; n++) {
    const v0 = (n / 3 - 0.5) * 0.11 * config.bodyWidth
    const segs = 26
    const length = 1.05 * len * (0.8 + 0.3 * hash3(1, n, 7))
    for (let i = 1; i <= segs; i++) {
      const f = i / segs
      const u = u0 - f * length
      const v = v0 * (1 - 0.4 * f) + 0.05 * sway * Math.sin(wave - f * 4.5 + n * 1.7) * f
      // The twist: the ribbon's width swings through zero and back as it spirals.
      const w = 0.055 * (1 - 0.5 * f) * Math.cos(f * 9 + n * 1.3 + TAU * grid.t)
      const fade = Math.min(0.95, 0.3 * f)
      grid.dot(grid.toWorld(pose, u, v), i % 3 ? ':' : '|', CORE, Math.min(0.95, fade + 0.15))
      for (const side of [-1, 1]) {
        grid.dot(grid.toWorld(pose, u, v + w * side), FRILLS[(i + n + (side > 0 ? 1 : 0)) % 4], FRILL, fade)
      }
    }
  }

  // A faint halo where the glow spills into the water, brighter and wider on each pulse.
  const h = 1.3 * (1 + 0.18 * flash)
  grid.shape(
    pose,
    0.32 * h + 0.1,
    (u, v) => Math.hypot((u - u0) / (a * h), v / (b * h)) < 1 && u > u0 - 0.08 && grid.paint(RIM, 'glow', '.'),
    { fade: clamp(0.55 - 0.3 * flash, 0, 0.95) },
  )

  // The bell, lit from within.
  grid.shape(
    pose,
    0.42 * Math.max(1, config.bodyWidth),
    (u, v) => {
      const du = (u - u0) / a
      const dv = v / b
      const r2 = du * du + dv * dv
      const margin = u0 - 0.04 * dv * dv
      if (r2 > 1 || u < margin) {
        // A row of scalloped lobes hanging just off the margin.
        if (Math.abs(dv) > 1 || u > margin || u < margin - 0.04) return false
        const lobe = 0.04 * Math.sin(frac((dv + 1) * 5.5) * Math.PI)
        return u > margin - lobe && grid.paint(LOBES, 'lit', 'o')
      }
      const r = Math.sqrt(r2)
      if (r > 0.88) return grid.paint(RIM, 'lit', ':;')
      // A dusting of white dots over the top of the dome.
      if (du > 0.3) {
        const gu = Math.round(du * 11)
        const gv = Math.round(dv * 13)
        if (Math.hypot(du * 11 - gu, dv * 13 - gv) < 0.32 && hash3(gu, gv, 1) > 0.45) return grid.paint(DOTS, 'lit', ".'")
      }
      // Radial ribs, brighter toward the rim.
      if (r > 0.35 && frac((Math.atan2(dv, du) / Math.PI) * 6) < 0.1) return grid.paint(RIM, 'lit', '|')
      // Brightest at the crown and toward the rim, a little dimmer in the middle.
      const glow = 0.75 + 0.25 * Math.max(clamp(du, 0, 1), r * r)
      const c = mix(BODY, CROWN, clamp(du, 0, 1) * 0.8)
      return grid.paint([c[0] * glow, c[1] * glow, c[2] * glow], 'lit', ' .')
    },
    { light: (0.92 + 0.18 * sq) * (1 + 0.6 * flash) },
  )
}
