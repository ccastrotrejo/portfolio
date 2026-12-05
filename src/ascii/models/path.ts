import type { AsciiConfig } from '../config.ts'
import type { Vec } from '../raster.ts'

const TAU = Math.PI * 2

export interface Pose {
  position: Vec
  /** Direction of travel in radians (0 = right, y down). */
  angle: number
}

/**
 * Where the animal is at loop time `t` (0..1). Every path closes on itself after a
 * whole number of laps so frame 0 follows the last frame seamlessly. `extent` is the
 * animal's half-size, used to start and end the `pass` path fully off-canvas.
 */
export function pathPose(config: AsciiConfig, t: number, aspect: number, extent: number): Pose {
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
      const lap = (laps * t) % 1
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
