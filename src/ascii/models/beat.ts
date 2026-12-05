import type { AsciiConfig } from '../config.ts'
import { TAU, frac } from '../math.ts'

export interface Beat {
  /** Progress through the current beat slot, 0..1. */
  slot: number
  /** 0 at rest → 1 at the peak of the stroke; 0 throughout the hold. */
  stroke: number
  /** Eases 0 → 1 → 0 across the hold, so nothing jumps when it starts or ends. */
  holding: number
}

/**
 * A repeating beat (wingbeat, pulse, flipper stroke) at loop time `t`: `flapSpeed`
 * beats per loop, each stroking in the first `1 - glide` of its slot and holding
 * for the rest. Whole beats per loop keep the animation seamless.
 */
export function beatAt(t: number, config: AsciiConfig): Beat {
  const slot = frac(config.flapSpeed * t)
  const active = 1 - config.glide
  if (slot < active) return { slot, stroke: 0.5 - 0.5 * Math.cos((TAU * slot) / active), holding: 0 }
  return { slot, stroke: 0, holding: Math.sin((Math.PI * (slot - active)) / config.glide) }
}
