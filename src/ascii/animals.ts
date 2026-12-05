/**
 * Animal registry and frame rendering. To add an animal, write a model function
 * `(config, grid) => void` in `models/` that draws loop time `grid.t` into the grid,
 * then register it here with the controls it reads.
 */
import { normalizeConfig, type AnimalId, type AsciiConfig, type NumericKey } from './config.ts'
import { CellGrid, type CellFrame } from './grid.ts'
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

/** Loop frame `index` of `config.frameCount`. */
export function renderFrame(input: AsciiConfig, index: number): CellFrame {
  const config = normalizeConfig(input)
  const n = config.frameCount
  const grid = new CellGrid(config, (((index % n) + n) % n) / n)
  ANIMALS[config.animal].draw(config, grid)
  return grid.frame()
}

export function renderFrames(input: AsciiConfig): CellFrame[] {
  const config = normalizeConfig(input)
  return Array.from({ length: config.frameCount }, (_, index) => renderFrame(config, index))
}
