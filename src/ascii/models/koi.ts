/**
 * Top-down koi. The spine trails the swim path behind the head, and a travelling
 * wave that grows toward the tail swishes it. Each point is classified by its
 * nearest spot on that bent spine (how far along, how far across), so the pattern
 * rides along with every bend. See-through fins, a forked fan tail, glossy eyes.
 *
 * Body profile and varieties adapted from Mukund Kapoor's ascii-chrome-theme (MIT,
 * see ../LICENSE-ascii-chrome-theme).
 */
import type { AsciiConfig } from '../config.ts'
import type { CellGrid, RGB, Vec } from '../grid.ts'
import { TAU, hash3, smoothstep } from '../math.ts'
import { trailSpine } from './path.ts'

const NODES = 14
/** Where the tail fin starts, as a fraction of length. */
const TAIL_START = 0.82
const SEED = 1.37

const WHITE: RGB = [244, 240, 230]
const PEARL: RGB = [222, 217, 206]
const RED: RGB = [222, 66, 40]
const BLACK: RGB = [34, 34, 40]
const GOLD: RGB = [238, 182, 64]
const ORANGE: RGB = [236, 124, 44]
const FIN_DARK: RGB = [236, 226, 214]
const FIN_LIGHT: RGB = [206, 196, 182]
const EYE: RGB = [14, 12, 16]
const GLINT: RGB = [255, 252, 246]

/** Body half-width at s (0 snout → 1 tail tip), as a fraction of length. */
function halfWidth(s: number, config: AsciiConfig) {
  const peduncle = 0.116 * (1 - config.taper) + 0.006
  let w: number
  if (s < 0.12) w = 0.1 * Math.pow(Math.sin(((s / 0.12) * Math.PI) / 2), 0.6)
  else if (s < 0.35) w = 0.1 + 0.016 * Math.sin(((s - 0.12) / 0.23) * (Math.PI / 2))
  else if (s < TAIL_START) w = 0.116 - (0.116 - peduncle) * smoothstep(0.35, TAIL_START, s)
  // The caudal fin fans out, forked at the end.
  else w = peduncle + ((s - TAIL_START) / (1 - TAIL_START)) * 0.1 * config.tailSize
  return w * config.bodyWidth
}

/** A smooth blotchy field for the pattern. */
function blotch(s: number, a: number, seed: number) {
  return (
    Math.sin(s * 11 + seed) * Math.cos(a * 22 + seed * 1.3) +
    0.6 * Math.sin(s * 23 + a * 15 + seed * 2.1) +
    0.35 * Math.sin(s * 5 - seed * 0.7)
  )
}

export function koi(config: AsciiConfig, grid: CellGrid) {
  const L = config.bodyLength
  const phase = TAU * config.waveCycles * grid.t
  const nodes = trailSpine(config, grid.t, grid.aspect, L, NODES)
  // On paper, pure white vanishes: use a pearly grey there so the white still reads.
  const white = grid.theme === 'light' ? PEARL : WHITE
  const fin = grid.theme === 'light' ? FIN_LIGHT : FIN_DARK

  // The rendered spine: the trailing spine plus a travelling wave growing toward the tail.
  const spine: Vec[] = []
  const arc: number[] = [0]
  for (let i = 0; i < NODES; i++) {
    const s = i / (NODES - 1)
    const a = nodes[Math.max(0, i - 1)]
    const b = nodes[Math.min(NODES - 1, i + 1)]
    const tl = Math.hypot(a.x - b.x, a.y - b.y) || 1
    const tx = (a.x - b.x) / tl
    const ty = (a.y - b.y) / tl
    const off = L * config.waveAmplitude * Math.pow(s, 1.6) * Math.sin(phase - (s * TAU) / config.wavelength)
    spine.push({ x: nodes[i].x - ty * off, y: nodes[i].y + tx * off })
    if (i > 0) arc.push(arc[i - 1] + Math.hypot(spine[i].x - spine[i - 1].x, spine[i].y - spine[i - 1].y))
  }
  const total = arc[NODES - 1] || 1
  const mid = spine[NODES >> 1]
  const pose = { x: mid.x, y: mid.y, heading: 0, span: L }
  const finBeat = 0.8 + 0.2 * Math.sin(phase)
  const ink = grid.ink

  grid.shape(pose, 0.8, (u, v) => {
    const px = mid.x + u * L
    const py = mid.y + v * L
    // Nearest point on the spine: how far along (s) and across (a, signed) the body.
    let best = Infinity
    let s = 0
    let a = 0
    let past = false
    for (let i = 0; i < NODES - 1; i++) {
      const p = spine[i]
      const sx = spine[i + 1].x - p.x
      const sy = spine[i + 1].y - p.y
      const len2 = sx * sx + sy * sy || 1
      const raw = ((px - p.x) * sx + (py - p.y) * sy) / len2
      const q = Math.min(1, Math.max(0, raw))
      const sl = Math.sqrt(len2)
      const cross = sx * (py - p.y) - sy * (px - p.x)
      if (i === NODES - 2 && raw > 1) {
        // Beyond the tip: measure across from the tip's own line, not to the tip point.
        const across = Math.abs(cross) / sl
        if (across * across < best) {
          best = across * across
          s = 1
          past = true
          a = (across / L) * Math.sign(cross)
        }
        continue
      }
      const d2 = (px - p.x - sx * q) ** 2 + (py - p.y - sy * q) ** 2
      if (d2 < best) {
        best = d2
        s = (arc[i] + q * sl) / total
        a = (Math.sqrt(d2) / L) * (cross >= 0 ? 1 : -1)
        past = false
      }
    }
    if (past) return false
    const aa = Math.abs(a)
    const w = halfWidth(s, config)
    ink.au = s
    ink.av = a

    // Pectoral fins at the shoulders, pelvic fins further back: see-through.
    const fins = config.finSize
    const pect = s > 0.17 && s < 0.34 && aa < w + 0.1 * fins * finBeat * Math.sin(((s - 0.17) / 0.17) * Math.PI)
    const pelvic = s > 0.48 && s < 0.6 && aa < w + 0.05 * fins * Math.sin(((s - 0.48) / 0.12) * Math.PI)
    if (aa > w) return (pect || pelvic) && grid.paint(fin, 'glass', '-=')
    if (s > TAIL_START) {
      // A shallow V-notch at the very end of the forked tail.
      if (s > 0.93 && aa < ((s - 0.93) / 0.07) * 0.06 * config.tailSize) return false
      return grid.paint(fin, 'glass', s > 0.9 ? '/\\' : '=')
    }

    const patch = blotch(s, a, SEED) > 0.25
    switch (config.variety) {
      case 'kohaku':
        return grid.paint(patch && s < 0.8 ? RED : white)
      case 'sanke':
        if (hash3(Math.round(s * 30), Math.round(a * 60), 1) > 0.9 && s > 0.15) return grid.paint(BLACK, 'dark')
        return grid.paint(patch && s < 0.8 ? RED : white)
      case 'showa':
        if (blotch(s, a, SEED + 4) > 0.55) return grid.paint(white)
        return patch ? grid.paint(RED) : grid.paint(BLACK, 'dark', '%#')
      case 'ogon':
        return grid.paint(GOLD, 'shimmer')
      case 'chagoi': {
        const across = aa / w
        return grid.paint([ORANGE[0] * (1 - 0.15 * across), ORANGE[1] * (1 - 0.15 * across), ORANGE[2]], 'shimmer')
      }
    }
  })

  // Eyes: one glossy cell each, just inside the outline, when the head is wide enough for two.
  const across = halfWidth(0.09, config) * 0.55 * L
  if (2 * across >= grid.cellW) {
    const along = 0.09 * total
    let i = 0
    while (i < NODES - 2 && arc[i + 1] < along) i++
    const sl = arc[i + 1] - arc[i] || 1
    const q = (along - arc[i]) / sl
    const dx = (spine[i + 1].x - spine[i].x) / sl
    const dy = (spine[i + 1].y - spine[i].y) / sl
    const hx = spine[i].x + dx * q * sl
    const hy = spine[i].y + dy * q * sl
    for (const side of [-1, 1]) grid.spot({ x: hx - dy * across * side, y: hy + dx * across * side }, '●', GLINT, EYE)
  }
}
