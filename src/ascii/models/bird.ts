import type { AsciiConfig } from '../config.ts'
import { compact, ellipse, place, taperedSegment, type Shape, type Vec } from '../raster.ts'
import { pathPose } from './path.ts'

const TAU = Math.PI * 2
/** How far (radians of flap phase) the wingtip trails the inner wing. */
const TIP_LAG = 0.8
const BODY_SCALE = { length: 0.25, width: 0.55, tail: 0.4 }

/**
 * Flap phase at loop time `t`. Each flap beats in the first `1 - glide` of its slot
 * and holds level for the rest, so wings rest flat between beats without a jump.
 */
function flapPhase(t: number, flaps: number, glide: number): number {
  const u = (flaps * t) % 1
  const beat = 1 - glide
  return u < beat ? (TAU * u) / beat : 0
}

/**
 * Front-on bird: an oval body with a head and fanned tail, and two wings, each an
 * inner and an outer polyline segment. The inner wing swings by the flap angle; the
 * tip lags behind it so the stroke bends like a real wing. The body bobs against it.
 */
export function bird(config: AsciiConfig, t: number, aspect: number): Shape[] {
  const { wingSpan } = config
  // Shared body controls are tuned for a long fish; a bird's body is a compact oval.
  const height = config.bodyLength * BODY_SCALE.length
  const width = config.bodyWidth * BODY_SCALE.width
  const tailSize = config.tailSize * BODY_SCALE.tail
  const amplitude = (config.flapAmplitude * Math.PI) / 180
  const phase = flapPhase(t, config.flapSpeed, config.glide)
  const inner = amplitude * Math.sin(phase)
  const outer = inner + amplitude * 0.5 * Math.sin(phase - TIP_LAG)
  const bob = 0.05 * (inner / (Math.PI / 2))

  const headRadius = width * 0.38
  const shoulderX = width * 0.4
  const shoulderY = -height * 0.15 + bob
  const reach = Math.max(0, wingSpan / 2 - shoulderX)

  const shapes: (Shape | null)[] = [
    ellipse({ x: 0, y: bob }, width / 2, height / 2),
    ellipse({ x: 0, y: -height / 2 - headRadius * 0.5 + bob }, headRadius, headRadius),
    taperedSegment(
      { x: 0, y: height * 0.35 + bob },
      { x: 0, y: height * 0.35 + tailSize + bob },
      width * 0.2,
      width * 0.2 + tailSize * 0.3,
      0.8,
    ),
  ]

  for (const side of [-1, 1]) {
    const shoulder: Vec = { x: side * shoulderX, y: shoulderY }
    const elbow: Vec = {
      x: shoulder.x + side * Math.cos(inner) * reach * 0.45,
      y: shoulder.y - Math.sin(inner) * reach * 0.45,
    }
    const tip: Vec = {
      x: elbow.x + side * Math.cos(outer) * reach * 0.55,
      y: elbow.y - Math.sin(outer) * reach * 0.55,
    }
    shapes.push(taperedSegment(shoulder, elbow, width * 0.25, width * 0.15, 0.85))
    shapes.push(taperedSegment(elbow, tip, width * 0.15, width * 0.03, 0.85))
  }

  const pose = pathPose(config, t, aspect, wingSpan / 2)
  return place(compact(shapes), pose.position, 0)
}
