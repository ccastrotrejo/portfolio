/**
 * Animal registry and frame rendering. To add an animal, write a model function
 * `(config, grid) => void` in `models/` that draws loop time `grid.t` into the grid,
 * then register it here with the controls it reads.
 */
import { normalizeConfig, type AnimalId, type AsciiConfig, type NumericKey } from './config.ts'
import { CellGrid, type CellFrame } from './grid.ts'
import { bird } from './models/bird.ts'
import { koi } from './models/koi.ts'

export interface AnimalModel {
  label: string
  /** Animal-specific controls the model reads, in the order the lab shows them. */
  controls: NumericKey[]
  /** Draws loop time `grid.t` (0..1); the drawing at t must match the one at t + 1. */
  draw: (config: AsciiConfig, grid: CellGrid) => void
}

export const ANIMALS: Record<AnimalId, AnimalModel> = {
  koi: {
    label: 'Koi',
    controls: ['bodyLength', 'bodyWidth', 'taper', 'tailSize', 'finSize', 'waveAmplitude', 'waveCycles', 'wavelength'],
    draw: koi,
  },
  bird: {
    label: 'Swallow',
    controls: ['bodyLength', 'bodyWidth', 'tailSize', 'wingSpan', 'flapAmplitude', 'flapSpeed', 'glide'],
    draw: bird,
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
