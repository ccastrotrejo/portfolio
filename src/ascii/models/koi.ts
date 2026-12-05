import type { AsciiConfig } from '../config.ts'
import { compact, place, taperedSegment, type Shape, type Vec } from '../raster.ts'
import { pathPose } from './path.ts'

const TAU = Math.PI * 2
const SPINE_SEGMENTS = 20
/** Where along the body (0 = nose, 1 = tail root) the fish is widest. */
const WIDEST = 0.3
const TAIL_SPREAD = 0.5
const FIN_SWEEP = 0.9

/** Full body width at spine position `s`: a rounded head swelling to `WIDEST`, then tapering. */
function bodyWidthAt(s: number, width: number, taper: number): number {
  if (s < WIDEST) {
    const u = (WIDEST - s) / WIDEST
    return width * (0.35 + 0.65 * Math.sqrt(1 - u * u))
  }
  const u = (s - WIDEST) / (1 - WIDEST)
  return width * (1 - taper * Math.pow(u, 1.4))
}

function direction(from: Vec, to: Vec): Vec {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
}

function rotate(v: Vec, angle: number): Vec {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return { x: v.x * cos - v.y * sin, y: v.x * sin + v.y * cos }
}

function limb(root: Vec, dir: Vec, length: number, rootRadius: number, tipRadius: number, ink: number) {
  if (length <= 0) return null
  return taperedSegment(root, { x: root.x + dir.x * length, y: root.y + dir.y * length }, rootRadius, tipRadius, ink)
}

/**
 * Top-down koi. The spine is a chain of points displaced by a sine wave that travels
 * nose to tail (stronger toward the tail); a tapered width profile wraps it, with a
 * forked fan tail on the last segment and paddling pectoral and pelvic fins.
 */
export function koi(config: AsciiConfig, t: number, aspect: number): Shape[] {
  const { bodyLength: length, bodyWidth: width, taper, tailSize, finSize } = config
  const wavePhase = TAU * config.waveCycles * t

  const spine: Vec[] = []
  for (let i = 0; i <= SPINE_SEGMENTS; i++) {
    const s = i / SPINE_SEGMENTS
    const envelope = 0.15 + 0.85 * s * s
    spine.push({
      x: length / 2 - s * length,
      y: config.waveAmplitude * envelope * Math.sin(TAU * (s / config.wavelength) - wavePhase),
    })
  }
  const pointAt = (s: number) => spine[Math.round(s * SPINE_SEGMENTS)]
  const tangentAt = (s: number) => {
    const i = Math.min(SPINE_SEGMENTS - 1, Math.round(s * SPINE_SEGMENTS))
    return direction(spine[i], spine[i + 1])
  }

  const shapes: (Shape | null)[] = []
  for (let i = 0; i < SPINE_SEGMENTS; i++) {
    const s0 = i / SPINE_SEGMENTS
    const s1 = (i + 1) / SPINE_SEGMENTS
    shapes.push(
      taperedSegment(spine[i], spine[i + 1], bodyWidthAt(s0, width, taper) / 2, bodyWidthAt(s1, width, taper) / 2),
    )
  }

  const tailRoot = spine[SPINE_SEGMENTS]
  const tailDir = tangentAt(1)
  for (const [spread, reach] of [
    [-TAIL_SPREAD, 1],
    [0, 0.55],
    [TAIL_SPREAD, 1],
  ]) {
    shapes.push(limb(tailRoot, rotate(tailDir, spread), tailSize * reach, tailSize * 0.22, tailSize * 0.08, 0.75))
  }

  const paddle = 0.25 * Math.sin(wavePhase)
  for (const [s, scale] of [
    [0.28, 1],
    [0.58, 0.6],
  ]) {
    const root = pointAt(s)
    const back = tangentAt(s)
    for (const side of [-1, 1]) {
      const dir = rotate(back, side * (FIN_SWEEP + paddle))
      shapes.push(limb(root, dir, finSize * scale + width * 0.3, finSize * scale * 0.3, finSize * scale * 0.1, 0.7))
    }
  }

  const pose = pathPose(config, t, aspect, length / 2 + tailSize)
  return place(compact(shapes), pose.position, pose.angle)
}
