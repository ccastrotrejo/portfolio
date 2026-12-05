/**
 * Animal registry and frame rendering. To add an animal, write a model function
 * `(config, t, aspect) => Shape[]` in `models/`, then register it here with the
 * controls it reads.
 */
import { normalizeConfig, type AnimalId, type AsciiConfig, type NumericKey } from './config.ts'
import { bird } from './models/bird.ts'
import { koi } from './models/koi.ts'
import { canvasAspect, rasterize, type Shape } from './raster.ts'

export interface AnimalModel {
  label: string
  /** Animal-specific controls the model reads, in the order the lab shows them. */
  controls: NumericKey[]
  /** Shapes at loop time `t` in 0..1; must equal its own output at `t + 1`. */
  build: (config: AsciiConfig, t: number, aspect: number) => Shape[]
}

export const ANIMALS: Record<AnimalId, AnimalModel> = {
  koi: {
    label: 'Koi',
    controls: ['bodyLength', 'bodyWidth', 'taper', 'tailSize', 'finSize', 'waveAmplitude', 'waveCycles', 'wavelength'],
    build: koi,
  },
  bird: {
    label: 'Bird',
    controls: ['bodyLength', 'bodyWidth', 'tailSize', 'wingSpan', 'flapAmplitude', 'flapSpeed', 'glide'],
    build: bird,
  },
}

/** Glyphs for loop frame `index` of `config.frameCount`. */
export function renderFrame(input: AsciiConfig, index: number): string {
  const config = normalizeConfig(input)
  const t = (((index % config.frameCount) + config.frameCount) % config.frameCount) / config.frameCount
  return rasterize(ANIMALS[config.animal].build(config, t, canvasAspect(config)), config)
}

export function renderFrames(input: AsciiConfig): string[] {
  const config = normalizeConfig(input)
  return Array.from({ length: config.frameCount }, (_, index) => renderFrame(config, index))
}

/** Shape of a saved `src/ascii/<name>.json`, as played by `AsciiAnimation`. */
export interface AsciiFrames {
  name: string
  fps: number
  cols: number
  rows: number
  frames: string[]
}
