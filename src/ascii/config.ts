/**
 * Every taste value for an ASCII animal lives in one flat config. Numeric controls
 * declare their bounds here so the lab sliders and the bounds test share one source.
 */

export type AnimalId = 'koi' | 'bird'
export type SwimPath = 'still' | 'circle' | 'figure8' | 'pass'

export interface AsciiConfig {
  animal: AnimalId
  cols: number
  rows: number
  /** Glyphs from empty to dense; index 0 is the background. */
  ramp: string
  fontFamily: string
  fontSize: number
  lineHeight: number
  /** Monospace advance width in em; measured in the lab, drives cell aspect. */
  charWidth: number
  fps: number
  frameCount: number
  invert: boolean
  threshold: number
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

export const DEFAULT_RAMP = ' .:-=+*#%@'

export const FONT_FAMILIES = [
  'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  'Menlo, monospace',
  '"Courier New", Courier, monospace',
  'Monaco, monospace',
  'monospace',
]

export const SWIM_PATHS: SwimPath[] = ['still', 'circle', 'figure8', 'pass']

export const DEFAULT_CONFIG: AsciiConfig = {
  animal: 'koi',
  cols: 80,
  rows: 24,
  ramp: DEFAULT_RAMP,
  fontFamily: FONT_FAMILIES[0],
  fontSize: 12,
  lineHeight: 1.2,
  charWidth: 0.6,
  fps: 12,
  frameCount: 24,
  invert: false,
  threshold: 0.08,
  bodyLength: 0.8,
  bodyWidth: 0.2,
  taper: 0.8,
  tailSize: 0.25,
  finSize: 0.14,
  waveAmplitude: 0.08,
  waveCycles: 1,
  wavelength: 1,
  path: 'still',
  drift: 0.15,
  laps: 1,
  heading: 0,
  wingSpan: 1,
  flapAmplitude: 40,
  flapSpeed: 2,
  glide: 0.2,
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
    spec('fontSize', 'Font size', 6, 28, 1, 'px'),
    spec('lineHeight', 'Line height', 0.8, 2, 0.05),
  ],
  timing: [
    spec('fps', 'FPS', 2, 60, 1),
    spec('frameCount', 'Frames', 4, 120, 1, 'seamless loop length'),
  ],
  tone: [spec('threshold', 'Threshold', 0, 0.6, 0.01, 'density below → blank')],
  path: [
    spec('drift', 'Drift', 0, 0.4, 0.01, 'path size'),
    spec('laps', 'Laps', 1, 3, 1, 'path cycles per loop'),
    spec('heading', 'Heading', -180, 180, 1, 'deg, still path only'),
  ],
  animal: [
    spec('bodyLength', 'Body length', 0.3, 2, 0.01, '× canvas height'),
    spec('bodyWidth', 'Body width', 0.05, 0.5, 0.01, '× canvas height'),
    spec('taper', 'Taper', 0, 0.95, 0.01),
    spec('tailSize', 'Tail size', 0, 0.6, 0.01),
    spec('finSize', 'Fin size', 0, 0.4, 0.01),
    spec('waveAmplitude', 'Wave amplitude', 0, 0.3, 0.005),
    spec('waveCycles', 'Wave frequency', 1, 6, 1, 'beats per loop'),
    spec('wavelength', 'Wavelength', 0.3, 3, 0.05, '× body length'),
    spec('wingSpan', 'Wing span', 0.2, 2, 0.01, 'tip to tip'),
    spec('flapAmplitude', 'Flap amplitude', 0, 80, 1, 'deg'),
    spec('flapSpeed', 'Flap speed', 1, 8, 1, 'flaps per loop'),
    spec('glide', 'Glide', 0, 0.8, 0.01, 'share of each flap held'),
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

/**
 * Clamps every numeric value into its declared bounds, snaps whole-step values, and
 * fills missing keys from defaults. Applied to loaded configs and before rendering.
 */
export function normalizeConfig(input: Partial<AsciiConfig>): AsciiConfig {
  const config: AsciiConfig = { ...DEFAULT_CONFIG, ...input }
  for (const { key, min, max, step } of NUMERIC_SPECS) {
    const raw = Number(config[key])
    const value = Number.isFinite(raw) ? raw : DEFAULT_CONFIG[key]
    const clamped = Math.min(max, Math.max(min, value))
    config[key] = Number.isInteger(step) ? Math.round(clamped) : clamped
  }
  if (!(Number.isFinite(config.charWidth) && config.charWidth > 0.2 && config.charWidth < 2)) {
    config.charWidth = DEFAULT_CONFIG.charWidth
  }
  if (config.animal !== 'koi' && config.animal !== 'bird') config.animal = DEFAULT_CONFIG.animal
  if (!SWIM_PATHS.includes(config.path)) config.path = DEFAULT_CONFIG.path
  if (typeof config.fontFamily !== 'string' || !config.fontFamily) {
    config.fontFamily = DEFAULT_CONFIG.fontFamily
  }
  config.ramp = sanitizeRamp(config.ramp)
  config.invert = Boolean(config.invert)
  return config
}

/** A ramp needs at least two distinct glyphs and no line breaks; otherwise use the default. */
export function sanitizeRamp(ramp: unknown): string {
  if (typeof ramp !== 'string') return DEFAULT_RAMP
  const clean = ramp.replace(/[\r\n\t]/g, '')
  return new Set(clean).size >= 2 ? clean : DEFAULT_RAMP
}
