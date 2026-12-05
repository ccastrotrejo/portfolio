import { useEffect, useState, type CSSProperties } from 'react'
import type { AsciiFrames } from './animals.ts'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

export interface AsciiAnimationProps {
  data: AsciiFrames
  /** Match the font settings the animation was dialed in with; proportions depend on them. */
  fontSize?: number
  lineHeight?: number
  fontFamily?: string
  className?: string
  /** Describes the animation to assistive technology; omit when it is decorative. */
  label?: string
}

/**
 * Loops a saved ASCII frames JSON in a `<pre>`. Shows the first frame as a still
 * under reduced motion. Decorative (hidden from assistive technology) unless labelled.
 */
export function AsciiAnimation({
  data,
  fontSize = 12,
  lineHeight = 1.2,
  fontFamily = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  className,
  label,
}: AsciiAnimationProps) {
  const { frames, fps } = data
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (frames.length < 2 || fps <= 0) return
    const query = window.matchMedia(REDUCED_MOTION)
    let timer: ReturnType<typeof setInterval> | undefined

    const sync = () => {
      clearInterval(timer)
      timer = undefined
      setIndex(0)
      if (!query.matches) timer = setInterval(() => setIndex((i) => (i + 1) % frames.length), 1000 / fps)
    }
    sync()
    query.addEventListener('change', sync)
    return () => {
      query.removeEventListener('change', sync)
      clearInterval(timer)
    }
  }, [frames, fps])

  const style: CSSProperties = { fontSize, lineHeight, fontFamily, margin: 0 }
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }

  return (
    <pre className={className} style={style} {...a11y}>
      {frames[index] ?? frames[0] ?? ''}
    </pre>
  )
}
