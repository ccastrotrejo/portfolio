import { describe, expect, it } from 'vitest'
import { ANIMALS, renderFrame } from './animals.ts'
import { DEFAULT_CONFIG, NUMERIC_SPECS, SWIM_PATHS, normalizeConfig, type AnimalId, type AsciiConfig } from './config.ts'

const animals = Object.keys(ANIMALS) as AnimalId[]

/** Renders a handful of frames across the loop; the full loop is too slow for a sweep. */
function sampleFrames(config: AsciiConfig): string[] {
  const n = config.frameCount
  return [0, Math.floor(n / 4), Math.floor(n / 2), Math.floor((3 * n) / 4)].map((i) => renderFrame(config, i))
}

function expectSaneRender(config: AsciiConfig) {
  const frames = sampleFrames(config)
  const glyphs = new Set(config.ramp)
  for (const frame of frames) {
    const lines = frame.split('\n')
    expect(lines).toHaveLength(config.rows)
    for (const line of lines) {
      expect(Array.from(line)).toHaveLength(config.cols)
      for (const glyph of line) expect(glyphs.has(glyph)).toBe(true)
    }
  }
  // The animal shows up somewhere in the loop without flooding the canvas.
  const ramp = Array.from(config.ramp)
  const background = config.invert ? ramp[ramp.length - 1] : ramp[0]
  const coverage = frames.map((frame) => {
    const cells = Array.from(frame.replaceAll('\n', ''))
    return cells.filter((glyph) => glyph !== background).length / cells.length
  })
  expect(Math.max(...coverage)).toBeGreaterThan(0)
  expect(Math.max(...coverage)).toBeLessThan(0.8)
}

describe('ascii animals', () => {
  for (const animal of animals) {
    describe(animal, () => {
      for (const spec of NUMERIC_SPECS) {
        it(`renders at both ends of ${spec.key}`, () => {
          for (const value of [spec.min, spec.max]) {
            expectSaneRender(normalizeConfig({ ...DEFAULT_CONFIG, animal, [spec.key]: value }))
          }
        })
      }

      for (const path of SWIM_PATHS) {
        it(`renders and loops seamlessly on the ${path} path`, () => {
          const config = normalizeConfig({ ...DEFAULT_CONFIG, animal, path, drift: 0.3, laps: 2, waveCycles: 3, flapSpeed: 3 })
          expectSaneRender(config)
          expect(renderFrame(config, config.frameCount)).toBe(renderFrame(config, 0))
        })
      }

      it('renders inverted', () => {
        expectSaneRender(normalizeConfig({ ...DEFAULT_CONFIG, animal, invert: true }))
      })
    })
  }

  it('moves between frames', () => {
    for (const animal of animals) {
      const config = normalizeConfig({ ...DEFAULT_CONFIG, animal })
      expect(renderFrame(config, 3)).not.toBe(renderFrame(config, 0))
    }
  })

  it('clamps out-of-range and malformed values from loaded configs', () => {
    const config = normalizeConfig({ cols: 9999, fps: Number.NaN, ramp: 'xx', path: 'zigzag' as AsciiConfig['path'] })
    expect(config.cols).toBe(160)
    expect(config.fps).toBe(DEFAULT_CONFIG.fps)
    expect(config.ramp).toBe(DEFAULT_CONFIG.ramp)
    expect(config.path).toBe(DEFAULT_CONFIG.path)
  })
})
