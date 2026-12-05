import type { AsciiConfig } from '../config.ts'
import { TAU, clamp, frac } from '../math.ts'
import type { Vec } from '../grid.ts'

export interface PathPose {
  position: Vec
  /** Direction of travel in radians (0 = right, y down). */
  angle: number
}

/**
 * Where the animal is at loop time `t`. Every path closes on itself after a whole
 * number of laps, so the last frame flows into the first. `extent` is the animal's
 * half-size, used to start and end the `pass` path fully off-canvas.
 */
export function pathPose(config: AsciiConfig, t: number, aspect: number, extent: number): PathPose {
  const { drift, laps } = config
  const phase = TAU * laps * t
  const rx = drift * aspect
  const ry = drift
  switch (config.path) {
    case 'circle':
      return {
        position: { x: rx * Math.cos(phase), y: ry * Math.sin(phase) },
        angle: Math.atan2(ry * Math.cos(phase), -rx * Math.sin(phase)),
      }
    case 'figure8':
      return {
        position: { x: rx * Math.sin(phase), y: (ry / 2) * Math.sin(2 * phase) },
        angle: Math.atan2(ry * Math.cos(2 * phase), rx * Math.cos(phase)),
      }
    case 'pass': {
      const span = aspect + 2 * extent
      const lap = frac(laps * t)
      const sway = ry * 0.5
      return {
        position: { x: -span / 2 + span * lap, y: sway * Math.sin(TAU * lap) },
        angle: Math.atan2(sway * TAU * Math.cos(TAU * lap), span),
      }
    }
    case 'still':
      return { position: { x: 0, y: 0 }, angle: (config.heading * Math.PI) / 180 }
  }
}

/** Largest bend between neighbouring spine joints, radians. */
const STIFFNESS = 0.22
const TRAIL_STEP = 1 / 2000

/**
 * A head-first spine of `nodes` points, `length` long, that follows the path behind
 * the head, so the body bends around curves instead of sliding along them. A
 * stiffness limit per joint keeps tight paths from folding it.
 */
export function trailSpine(config: AsciiConfig, t: number, aspect: number, length: number, nodes: number): Vec[] {
  const head = pathPose(config, t, aspect, length)
  if (config.path === 'still') {
    // Hold the body, not the head, at the centre.
    head.position = { x: (Math.cos(head.angle) * length) / 2, y: (Math.sin(head.angle) * length) / 2 }
  }
  const seg = length / (nodes - 1)
  const targets: Vec[] = [head.position]

  if (config.path !== 'still' && config.drift > 0) {
    let prev = head.position
    let travelled = 0
    for (let step = 1; step < 3 / TRAIL_STEP && targets.length < nodes; step++) {
      const at = pathPose(config, t - step * TRAIL_STEP, aspect, length).position
      const d = Math.hypot(at.x - prev.x, at.y - prev.y)
      if (d > 0.1) break // the pass path wrapping around
      travelled += d
      prev = at
      if (travelled >= targets.length * seg) targets.push(at)
    }
  }

  const spine: Vec[] = [head.position]
  let angle = head.angle + Math.PI
  for (let i = 1; i < nodes; i++) {
    const from = spine[i - 1]
    const target = targets[i]
    if (target) {
      let diff = (Math.atan2(target.y - from.y, target.x - from.x) - angle) % TAU
      if (diff > Math.PI) diff -= TAU
      if (diff < -Math.PI) diff += TAU
      angle += clamp(diff, -STIFFNESS, STIFFNESS)
    }
    spine.push({ x: from.x + Math.cos(angle) * seg, y: from.y + Math.sin(angle) * seg })
  }
  return spine
}
