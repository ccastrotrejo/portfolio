import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AsciiAnimation } from './AsciiAnimation.tsx'

const data = { name: 'test', fps: 10, cols: 2, rows: 1, frames: ['a1', 'b2', 'c3'] }

function mockReducedMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

describe('AsciiAnimation', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('loops through frames at the saved fps', () => {
    mockReducedMotion(false)
    const { container } = render(<AsciiAnimation data={data} />)
    const pre = container.querySelector('pre')!
    expect(pre.textContent).toBe('a1')
    act(() => vi.advanceTimersByTime(100))
    expect(pre.textContent).toBe('b2')
    act(() => vi.advanceTimersByTime(200))
    expect(pre.textContent).toBe('a1')
  })

  it('holds the first frame under reduced motion', () => {
    mockReducedMotion(true)
    const { container } = render(<AsciiAnimation data={data} />)
    act(() => vi.advanceTimersByTime(1000))
    expect(container.querySelector('pre')!.textContent).toBe('a1')
  })

  it('is decorative unless labelled', () => {
    mockReducedMotion(false)
    const { container, rerender } = render(<AsciiAnimation data={data} />)
    expect(container.querySelector('pre')!.getAttribute('aria-hidden')).toBe('true')
    rerender(<AsciiAnimation data={data} label="A koi swimming" />)
    const pre = container.querySelector('pre')!
    expect(pre.getAttribute('role')).toBe('img')
    expect(pre.getAttribute('aria-label')).toBe('A koi swimming')
  })
})
