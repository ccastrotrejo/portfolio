/**
 * Every taste value for an ASCII animal lives in one flat config. Numeric controls
 * declare their bounds here so the lab sliders and the bounds test share one source.
 */

export const ANIMAL_IDS = ['koi', 'bird', 'butterfly', 'jellyfish', 'turtle'] as const
export type AnimalId = (typeof ANIMAL_IDS)[number]
export type SwimPath = 'still' | 'circle' | 'figure8' | 'pass'
export type Theme = 'dark' | 'light'
export type KoiVariety = 'kohaku' | 'sanke' | 'showa' | 'ogon' | 'chagoi'

export interface AsciiConfig {
  animal: AnimalId
  variety: KoiVariety
  cols: number
  rows: number
  /** Cell width in CSS px. */
  cellWidth: number
  /** Cell height over width; with cellWidth this sets the shipped size and proportions. */
  cellAspect: number
  /** Glyph size as a fraction of cell height. */
  glyphScale: number
  fontFamily: string
  theme: Theme
  /** Background grid line strength. */
  grid: number
  hueShift: number
  shimmer: number
  sparkle: number
  /** Fades the whole animal toward the background. */
  fade: number
  /** Share of a cell's samples that must hit for it to become a solid tile. */
  solidity: number
  /** Skin texture glyphs, sparse (bright skin) to dense (shadow). */
  ramp: string
  fps: number
  frameCount: number
  bodyLength: number
  bodyWidth: number
  taper: number
  tailSize: number
  finSize: number
  waveAmplitude: number
  waveCycles: number
  wavelength: number
  path: SwimPath
  drift: number
  laps: number
  heading: number
  wingSpan: number
  flapAmplitude: number
  flapSpeed: number
  glide: number
  /** How many of the animal to draw. */
  count: number
  /** How far instances scatter from the centre, × canvas height. */
  spread: number
  /** How much smaller the smallest instance can be. */
  sizeVariance: number
  /** How far out of step instances move: 0 in unison → 1 fully staggered. */
  desync: number
  /** How much smaller (farther) instances fade toward the background. */
  depthFade: number
  /** Rerolls instance positions, sizes and timing. */
  seed: number
}

export type NumericKey = {
  [K in keyof AsciiConfig]: AsciiConfig[K] extends number ? K : never
}[keyof AsciiConfig]

export interface NumericSpec {
  key: NumericKey
  label: string
  min: number
  max: number
  step: number
  hint?: string
}

export const DEFAULT_RAMP = '.:;+=*%#'

export const FONT_FAMILIES = [
  'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  'Menlo, monospace',
  '"Courier New", Courier, monospace',
  'Monaco, monospace',
  'monospace',
]

export const SWIM_PATHS: SwimPath[] = ['still', 'circle', 'figure8', 'pass']
export const THEMES: Theme[] = ['dark', 'light']
export const KOI_VARIETIES: KoiVariety[] = ['kohaku', 'sanke', 'showa', 'ogon', 'chagoi']

export const DEFAULT_CONFIG: AsciiConfig = {
  animal: 'koi',
  variety: 'kohaku',
  cols: 64,
  rows: 28,
  cellWidth: 10,
  cellAspect: 1.45,
  glyphScale: 0.74,
  fontFamily: FONT_FAMILIES[0],
  theme: 'dark',
  grid: 1,
  hueShift: 0,
  shimmer: 0.3,
  sparkle: 0.08,
  fade: 0,
  solidity: 0.6,
  ramp: DEFAULT_RAMP,
  fps: 12,
  frameCount: 24,
  bodyLength: 0.8,
  bodyWidth: 1,
  taper: 0.76,
  tailSize: 1,
  finSize: 1,
  waveAmplitude: 0.06,
  waveCycles: 1,
  wavelength: 1.4,
  path: 'still',
  drift: 0.15,
  laps: 1,
  heading: 0,
  wingSpan: 1,
  flapAmplitude: 0.78,
  flapSpeed: 2,
  glide: 0.3,
  count: 1,
  spread: 0.6,
  sizeVariance: 0.35,
  desync: 1,
  depthFade: 0.4,
  seed: 1,
}

const spec = (
  key: NumericKey,
  label: string,
  min: number,
  max: number,
  step: number,
  hint?: string,
): NumericSpec => ({ key, label, min, max, step, hint })

/** Bounds for every numeric control. `animal` holds model-specific ones; see `ANIMALS`. */
export const SPEC_GROUPS = {
  layout: [
    spec('cols', 'Columns', 16, 160, 1),
    spec('rows', 'Rows', 8, 64, 1),
    spec('cellWidth', 'Cell width', 4, 24, 1, 'px'),
    spec('cellAspect', 'Cell aspect', 1, 2.2, 0.05, 'height ÷ width'),
    spec('glyphScale', 'Glyph size', 0.5, 1, 0.01, '× cell height'),
  ],
  look: [
    spec('grid', 'Grid', 0, 3, 0.05, 'line strength'),
    spec('hueShift', 'Hue shift', -180, 180, 1, 'deg'),
    spec('shimmer', 'Shimmer', 0, 1, 0.01, 'iridescent roll'),
    spec('sparkle', 'Sparkle', 0, 0.5, 0.01, 'white glints'),
    spec('fade', 'Fade', 0, 0.8, 0.01, 'toward background'),
    spec('solidity', 'Solidity', 0.2, 1, 0.2, 'coverage for a solid tile'),
  ],
  timing: [
    spec('fps', 'FPS', 2, 60, 1),
    spec('frameCount', 'Frames', 4, 120, 1, 'seamless loop length'),
  ],
  path: [
    spec('drift', 'Drift', 0, 0.4, 0.01, 'path size'),
    spec('laps', 'Laps', 1, 3, 1, 'path cycles per loop'),
    spec('heading', 'Heading', -180, 180, 1, 'deg, still path only'),
  ],
  flock: [
    spec('count', 'Count', 1, 12, 1),
    spec('spread', 'Spread', 0, 1.5, 0.01, '× canvas height'),
    spec('sizeVariance', 'Size variance', 0, 0.6, 0.01),
    spec('desync', 'Desync', 0, 1, 0.01, 'unison → staggered'),
    spec('depthFade', 'Depth fade', 0, 0.8, 0.01, 'smaller ones fade'),
    spec('seed', 'Seed', 1, 99, 1, 'reroll layout'),
  ],
  animal: [
    spec('bodyLength', 'Body length', 0.3, 1.6, 0.01, '× canvas height'),
    spec('bodyWidth', 'Body width', 0.5, 2, 0.01, '× natural'),
    spec('taper', 'Taper', 0, 1, 0.01, 'tail narrowing'),
    spec('tailSize', 'Tail size', 0, 2, 0.01, '× natural'),
    spec('finSize', 'Fin size', 0, 2.5, 0.01, '× natural'),
    spec('waveAmplitude', 'Wave amplitude', 0, 0.15, 0.005, '× body length'),
    spec('waveCycles', 'Wave frequency', 1, 6, 1, 'beats per loop'),
    spec('wavelength', 'Wavelength', 0.4, 3, 0.05, '× body length'),
    spec('wingSpan', 'Wing span', 0.4, 1.8, 0.01, '× natural'),
    spec('flapAmplitude', 'Flap amplitude', 0, 0.8, 0.01, 'how far wings fold'),
    spec('flapSpeed', 'Flap speed', 1, 8, 1, 'beats per loop'),
    spec('glide', 'Glide', 0, 0.8, 0.01, 'share of each beat held open'),
  ],
} satisfies Record<string, NumericSpec[]>

export type SpecGroup = keyof typeof SPEC_GROUPS

export const NUMERIC_SPECS: NumericSpec[] = Object.values(SPEC_GROUPS).flat()

const SPEC_BY_KEY = new Map(NUMERIC_SPECS.map((entry) => [entry.key, entry]))

export function getSpec(key: NumericKey): NumericSpec {
  const found = SPEC_BY_KEY.get(key)
  if (!found) throw new Error(`ascii: no bounds declared for ${key}`)
  return found
}

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback
}

/**
 * Clamps every numeric value into its declared bounds, snaps to whole steps where the
 * step is whole, and fills missing or unknown keys from defaults. Applied to loaded
 * configs and before rendering.
 */
export function normalizeConfig(input: Partial<AsciiConfig>): AsciiConfig {
  const config = { ...DEFAULT_CONFIG }
  for (const { key, min, max, step } of NUMERIC_SPECS) {
    const raw = Number(input[key])
    const value = input[key] !== undefined && Number.isFinite(raw) ? raw : DEFAULT_CONFIG[key]
    const clamped = Math.min(max, Math.max(min, value))
    config[key] = Number.isInteger(step) ? Math.round(clamped) : clamped
  }
  config.animal = oneOf(input.animal, ANIMAL_IDS, DEFAULT_CONFIG.animal)
  config.variety = oneOf(input.variety, KOI_VARIETIES, DEFAULT_CONFIG.variety)
  config.path = oneOf(input.path, SWIM_PATHS, DEFAULT_CONFIG.path)
  config.theme = oneOf(input.theme, THEMES, DEFAULT_CONFIG.theme)
  config.fontFamily = typeof input.fontFamily === 'string' && input.fontFamily ? input.fontFamily : DEFAULT_CONFIG.fontFamily
  config.ramp = sanitizeRamp(input.ramp)
  return config
}

/** A ramp needs at least two distinct glyphs and no whitespace; otherwise use the default. */
export function sanitizeRamp(ramp: unknown): string {
  if (typeof ramp !== 'string') return DEFAULT_RAMP
  const clean = ramp.replace(/\s/g, '')
  return new Set(clean).size >= 2 ? clean : DEFAULT_RAMP
}
