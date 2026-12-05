/**
 * Animal registry and frame rendering. To add an animal, write a model function
 * `(config, grid) => void` in `models/` that draws loop time `grid.t` into the grid,
 * then register it here with the controls it reads.
 */
import { normalizeConfig, type AnimalId, type AsciiConfig, type NumericKey } from './config.ts'
import { CellGrid, canvasAspect, type CellFrame } from './grid.ts'
import { frac, hash3 } from './math.ts'
import { bird } from './models/bird.ts'
import { butterfly } from './models/butterfly.ts'
import { jellyfish } from './models/jellyfish.ts'
import { koi } from './models/koi.ts'
import { turtle } from './models/turtle.ts'

/** A control the model reads, optionally relabelled for what it means on this animal. */
export type AnimalControl = NumericKey | [key: NumericKey, label: string, hint?: string]

export interface AnimalModel {
  label: string
  /** Controls the model reads, in the order the lab shows them. */
  controls: AnimalControl[]
  /** Applied when switching to this animal in the lab, for values that suit it better. */
  defaults?: Partial<AsciiConfig>
  /** Draws loop time `grid.t` (0..1); the drawing at t must match the one at t + 1. */
  draw: (config: AsciiConfig, grid: CellGrid) => void
}

export const ANIMALS: Record<AnimalId, AnimalModel> = {
  koi: {
    label: 'Koi',
    controls: ['bodyLength', 'bodyWidth', 'taper', 'tailSize', 'finSize', 'waveAmplitude', 'waveCycles', 'wavelength'],
    defaults: { bodyLength: 0.8, heading: 0 },
    draw: koi,
  },
  bird: {
    label: 'Swallow',
    controls: ['bodyLength', 'bodyWidth', 'tailSize', 'wingSpan', 'flapAmplitude', 'flapSpeed', 'glide'],
    defaults: { bodyLength: 0.8, heading: 0, flapSpeed: 2, glide: 0.3 },
    draw: bird,
  },
  butterfly: {
    label: 'Butterfly',
    controls: [
      ['bodyLength', 'Size', '× canvas height'],
      'bodyWidth',
      'wingSpan',
      ['flapAmplitude', 'Wing fold', 'how far wings close'],
      'flapSpeed',
      'glide',
    ],
    defaults: { bodyLength: 0.7, heading: -90, flapSpeed: 3, glide: 0.3 },
    draw: butterfly,
  },
  jellyfish: {
    label: 'Jellyfish',
    controls: [
      ['bodyLength', 'Bell size', '× canvas height'],
      ['bodyWidth', 'Bell width', '× natural'],
      ['tailSize', 'Tentacle length', '× natural'],
      ['flapAmplitude', 'Pulse squeeze'],
      ['flapSpeed', 'Pulses', 'per loop'],
      ['glide', 'Rest', 'share of each pulse held'],
      ['waveAmplitude', 'Tentacle sway'],
      ['waveCycles', 'Sway frequency', 'per loop'],
    ],
    defaults: { bodyLength: 0.45, heading: -90, flapSpeed: 1, glide: 0.4, tailSize: 0.8 },
    draw: jellyfish,
  },
  turtle: {
    label: 'Sea turtle',
    controls: [
      ['bodyLength', 'Size', '× canvas height'],
      ['bodyWidth', 'Shell width', '× natural'],
      ['finSize', 'Flipper size', '× natural'],
      ['flapAmplitude', 'Stroke sweep'],
      ['flapSpeed', 'Strokes', 'per loop'],
      ['glide', 'Glide', 'share of each stroke held'],
    ],
    defaults: { bodyLength: 0.8, heading: -90, flapSpeed: 1, glide: 0.2 },
    draw: turtle,
  },
}

export interface Instance {
  /** Offset from the centre, in world units. */
  x: number
  y: number
  /** Size multiplier, 1 for the largest. */
  scale: number
  /** Loop-time offset, 0..1. */
  phase: number
  fade: number
}

/**
 * Seeded layout for `config.count` instances, smallest (farthest) first so nearer
 * ones draw on top. A single instance sits at the centre, unchanged. On the `pass`
 * path instances only spread across it, so none pops in mid-canvas when it wraps.
 */
export function layoutInstances(config: AsciiConfig): Instance[] {
  if (config.count === 1) return [{ x: 0, y: 0, scale: 1, phase: 0, fade: 0 }]
  const { seed, spread, sizeVariance, desync, depthFade } = config
  const aspect = canvasAspect(config)
  const instances = Array.from({ length: config.count }, (_, i) => {
    const far = hash3(i, seed, 4)
    return {
      x: config.path === 'pass' ? 0 : (hash3(i, seed, 1) - 0.5) * spread * aspect,
      y: (hash3(i, seed, 2) - 0.5) * spread,
      scale: 1 - sizeVariance * far,
      phase: desync * hash3(i, seed, 3),
      fade: depthFade * far,
    }
  })
  return instances.sort((a, b) => a.scale - b.scale)
}

/** Loop frame `index` of `config.frameCount`. */
export function renderFrame(input: AsciiConfig, index: number): CellFrame {
  const config = normalizeConfig(input)
  const n = config.frameCount
  const t = (((index % n) + n) % n) / n
  const grid = new CellGrid(config, t)
  const { draw } = ANIMALS[config.animal]
  for (const instance of layoutInstances(config)) {
    grid.setInstance(frac(t + instance.phase), { x: instance.x, y: instance.y }, instance.fade)
    draw({ ...config, bodyLength: config.bodyLength * instance.scale }, grid)
  }
  return grid.frame()
}

export function renderFrames(input: AsciiConfig): CellFrame[] {
  const config = normalizeConfig(input)
  return Array.from({ length: config.frameCount }, (_, index) => renderFrame(config, index))
}
