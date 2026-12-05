import { useEffect, useRef } from 'react'
import { decodeFrame, type AsciiFrames } from './format.ts'
import { canvasSize, paintFrame } from './paint.ts'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

export interface AsciiAnimationProps {
  data: AsciiFrames
  className?: string
  /** Describes the animation to assistive technology; omit when it is decorative. */
  label?: string
}

/**
 * Loops a saved ASCII animation (`src/ascii/<name>.json`) on a canvas, at the cell
 * size and colours it was dialed in with. Holds the first frame under reduced motion.
 * Decorative (hidden from assistive technology) unless labelled.
 */
export function AsciiAnimation({ data, className, label }: AsciiAnimationProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { width, height } = canvasSize(data.style, data.cols, data.rows)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || data.frames.length === 0) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)

    const frames = data.frames.map((_, i) => decodeFrame(data, i))
    const query = window.matchMedia(REDUCED_MOTION)
    let timer: ReturnType<typeof setInterval> | undefined
    let index = 0

    const sync = () => {
      clearInterval(timer)
      timer = undefined
      index = 0
      paintFrame(ctx, frames[0], data.style, dpr)
      if (query.matches || frames.length < 2 || data.fps <= 0) return
      timer = setInterval(() => {
        index = (index + 1) % frames.length
        paintFrame(ctx, frames[index], data.style, dpr)
      }, 1000 / data.fps)
    }
    sync()
    query.addEventListener('change', sync)
    return () => {
      query.removeEventListener('change', sync)
      clearInterval(timer)
    }
  }, [data, width, height])

  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }
  return <canvas ref={canvasRef} className={className} style={{ width, height }} {...a11y} />
}
