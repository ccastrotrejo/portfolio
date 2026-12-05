import { describe, expect, it } from 'vitest'
import { ANIMALS, renderFrame } from './animals.ts'
import {
  DEFAULT_CONFIG,
  KOI_VARIETIES,
  NUMERIC_SPECS,
  SWIM_PATHS,
  THEMES,
  normalizeConfig,
  type AnimalId,
  type AsciiConfig,
} from './config.ts'
import { decodeFrame, encodeFrames } from './format.ts'
import { frameText } from './grid.ts'

const animals = Object.keys(ANIMALS) as AnimalId[]
const base = (animal: AnimalId) => ({ ...DEFAULT_CONFIG, ...ANIMALS[animal].defaults, animal })

/** A handful of frames across the loop; the full loop is too slow for a sweep. */
function sampleFrames(config: AsciiConfig) {
  const n = config.frameCount
  return [0, Math.floor(n / 4), Math.floor(n / 2), Math.floor((3 * n) / 4)].map((i) => renderFrame(config, i))
}

function expectSaneRender(config: AsciiConfig) {
  const frames = sampleFrames(config)
  for (const frame of frames) {
    expect(frame.glyphs).toHaveLength(config.cols * config.rows)
    expect(frameText(frame).split('\n')).toHaveLength(config.rows)
  }
  // The animal shows up somewhere in the loop without flooding the canvas.
  const coverage = frames.map((f) => f.glyphs.filter((g, i) => g !== ' ' || f.fill[i] >= 0).length / f.glyphs.length)
  expect(Math.max(...coverage)).toBeGreaterThan(0)
  expect(Math.max(...coverage)).toBeLessThan(0.8)
}

describe('ascii animals', () => {
  for (const animal of animals) {
    describe(animal, () => {
      for (const spec of NUMERIC_SPECS) {
        it(`renders at both ends of ${spec.key}`, () => {
          for (const value of [spec.min, spec.max]) {
            expectSaneRender(normalizeConfig({ ...base(animal), [spec.key]: value }))
          }
        })
      }

      for (const path of SWIM_PATHS) {
        it(`renders and loops seamlessly on the ${path} path`, () => {
          const config = normalizeConfig({ ...base(animal), path, drift: 0.3, laps: 2, waveCycles: 3, flapSpeed: 3 })
          expectSaneRender(config)
          expect(renderFrame(config, config.frameCount)).toEqual(renderFrame(config, 0))
        })
      }

      for (const theme of THEMES) {
        it(`renders on the ${theme} theme`, () => {
          expectSaneRender(normalizeConfig({ ...base(animal), theme }))
        })
      }
    })
  }

  for (const variety of KOI_VARIETIES) {
    it(`renders a ${variety} koi`, () => {
      expectSaneRender(normalizeConfig({ ...DEFAULT_CONFIG, animal: 'koi', variety }))
    })
  }

  it('draws a flock of separate, staggered instances that still loops', () => {
    for (const animal of animals) {
      const one = normalizeConfig({ ...base(animal), bodyLength: 0.4 })
      const flock = normalizeConfig({ ...one, count: 4, spread: 1, seed: 7 })
      const inked = (config: AsciiConfig) => {
        const frame = renderFrame(config, 0)
        return frame.glyphs.filter((g, i) => g !== ' ' || frame.fill[i] >= 0).length
      }
      expect(inked(flock)).toBeGreaterThan(inked(one) * 1.5)
      expect(renderFrame(flock, flock.frameCount)).toEqual(renderFrame(flock, 0))
    }
  })

    it('moves between frames', () => {
    for (const animal of animals) {
      const config = normalizeConfig(base(animal))
      expect(frameText(renderFrame(config, 3))).not.toBe(frameText(renderFrame(config, 0)))
    }
  })

  it('round-trips frames through the saved format', () => {
    const config = normalizeConfig({ ...DEFAULT_CONFIG, variety: 'showa' })
    const frames = [renderFrame(config, 0), renderFrame(config, 5)]
    const data = JSON.parse(JSON.stringify(encodeFrames('koi', config, frames)))
    frames.forEach((frame, i) => {
      const decoded = decodeFrame(data, i)
      expect(decoded.glyphs).toEqual(frame.glyphs)
      expect(decoded.fill.map((c) => c < 0)).toEqual(frame.fill.map((c) => c < 0))
      for (let j = 0; j < frame.glyphs.length; j++) {
        if (frame.glyphs[j] === ' ') continue
        for (const shift of [16, 8, 0]) {
          expect(Math.abs(((decoded.ink[j] >> shift) & 255) - ((frame.ink[j] >> shift) & 255))).toBeLessThanOrEqual(16)
        }
      }
    })
  })

  it('clamps out-of-range and malformed values from loaded configs', () => {
    const config = normalizeConfig({ cols: 9999, fps: Number.NaN, ramp: 'xx', path: 'zigzag' as AsciiConfig['path'] })
    expect(config.cols).toBe(160)
    expect(config.fps).toBe(DEFAULT_CONFIG.fps)
    expect(config.ramp).toBe(DEFAULT_CONFIG.ramp)
    expect(config.path).toBe(DEFAULT_CONFIG.path)
  })
})
