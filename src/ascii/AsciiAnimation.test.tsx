import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AsciiAnimation } from './AsciiAnimation.tsx'
import { DEFAULT_CONFIG } from './config.ts'
import { encodeFrames } from './format.ts'

const frame = (glyph: string) => ({ cols: 1, rows: 1, glyphs: [glyph], ink: [0xffffff], fill: [-1] })
const data = { ...encodeFrames('test', { ...DEFAULT_CONFIG, fps: 10 }, [frame('a'), frame('b'), frame('c')]), cols: 1, rows: 1 }

/** Records the glyphs painted since the last read. */
let painted: string[] = []

function mockReducedMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

const lastGlyph = () => painted.at(-1)

describe('AsciiAnimation', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    painted = []
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (target, prop) => (prop === 'fillText' ? (glyph: string) => painted.push(glyph) : target[prop as string] ?? (() => {})),
      set: (target, prop, value) => ((target[prop as string] = value), true),
    })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('loops through frames at the saved fps', () => {
    mockReducedMotion(false)
    render(<AsciiAnimation data={data} />)
    expect(lastGlyph()).toBe('a')
    act(() => vi.advanceTimersByTime(100))
    expect(lastGlyph()).toBe('b')
    act(() => vi.advanceTimersByTime(200))
    expect(lastGlyph()).toBe('a')
  })

  it('holds the first frame under reduced motion', () => {
    mockReducedMotion(true)
    render(<AsciiAnimation data={data} />)
    act(() => vi.advanceTimersByTime(1000))
    expect(painted).toEqual(['a'])
  })

  it('is decorative unless labelled', () => {
    mockReducedMotion(false)
    const { container, rerender } = render(<AsciiAnimation data={data} />)
    expect(container.querySelector('canvas')!.getAttribute('aria-hidden')).toBe('true')
    rerender(<AsciiAnimation data={data} label="A koi swimming" />)
    const canvas = container.querySelector('canvas')!
    expect(canvas.getAttribute('role')).toBe('img')
    expect(canvas.getAttribute('aria-label')).toBe('A koi swimming')
  })
})
