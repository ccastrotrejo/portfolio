/**
 * Dev-only dial-in tool for parametric ASCII animals. Every control re-renders the
 * preview at its shipping size; Save writes frames + config into src/ascii via the
 * dev-server middleware in scripts/asciiLabPlugin.ts.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ANIMALS, renderFrame, renderFrames, type AnimalControl } from '../ascii/animals.ts'
import {
  DEFAULT_CONFIG,
  FONT_FAMILIES,
  KOI_VARIETIES,
  SPEC_GROUPS,
  SWIM_PATHS,
  THEMES,
  getSpec,
  normalizeConfig,
  sanitizeRamp,
  type AnimalId,
  type AsciiConfig,
  type NumericSpec,
} from '../ascii/config.ts'
import { encodeFrames, styleOf } from '../ascii/format.ts'
import { canvasSize, paintFrame } from '../ascii/paint.ts'

const API = '/__ascii-lab'
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, init)
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? res.statusText)
  return body as T
}

function NumberControl({ spec, value, onChange }: { spec: NumericSpec; value: number; onChange: (value: number) => void }) {
  const id = `ctl-${spec.key}`
  return (
    <div className="lab-control">
      <label htmlFor={id}>
        {spec.label}
        {spec.hint && <span className="lab-hint"> {spec.hint}</span>}
      </label>
      <input
        id={id}
        type="range"
        min={spec.min}
        max={spec.max}
        step={spec.step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <input
        type="number"
        aria-label={`${spec.label} value`}
        min={spec.min}
        max={spec.max}
        step={spec.step}
        value={value}
        onChange={(e) => {
          const next = e.target.valueAsNumber
          if (Number.isFinite(next)) onChange(Math.min(spec.max, Math.max(spec.min, next)))
        }}
      />
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="lab-section">
      <legend>{title}</legend>
      {children}
    </fieldset>
  )
}

export function AsciiLab() {
  const [draft, setDraft] = useState<AsciiConfig>(DEFAULT_CONFIG)
  const config = useMemo(() => normalizeConfig(draft), [draft])
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [frame, setFrame] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [name, setName] = useState('koi')
  const [saved, setSaved] = useState<string[]>([])
  const [status, setStatus] = useState('')
  const [writtenPaths, setWrittenPaths] = useState<string[]>([])
  const [selected, setSelected] = useState('')

  const update = <K extends keyof AsciiConfig>(key: K, value: AsciiConfig[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }))

  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => setFrame((f) => (f + 1) % config.frameCount), 1000 / config.fps)
    return () => clearInterval(timer)
  }, [playing, config.fps, config.frameCount])

  const refreshSaved = () =>
    request<{ names: string[] }>('/list')
      .then(({ names }) => setSaved(names))
      .catch((error: Error) => setStatus(`Couldn't list saved configs: ${error.message}`))

  useEffect(() => {
    void refreshSaved()
  }, [])

  const current = frame % config.frameCount
  const style = useMemo(() => styleOf(config), [config])
  const size = canvasSize(style, config.cols, config.rows)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(size.width * dpr)
    canvas.height = Math.round(size.height * dpr)
    paintFrame(ctx, renderFrame(config, current), style, dpr)
  }, [config, current, style, size.width, size.height])

  const save = async () => {
    if (!NAME.test(name)) {
      setStatus('Name must be lowercase letters, digits, and single dashes.')
      return
    }
    setStatus('Saving…')
    try {
      const frames = renderFrames(config)
      const { paths } = await request<{ paths: string[] }>('/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, data: encodeFrames(name, config, frames), config }),
      })
      setWrittenPaths(paths)
      setStatus(`Saved ${frames.length} frames.`)
      setSelected(name)
      void refreshSaved()
    } catch (error) {
      setStatus(`Save failed: ${(error as Error).message}`)
    }
  }

  const load = async () => {
    if (!selected) return
    try {
      const { config: loaded } = await request<{ config: Partial<AsciiConfig> }>(
        `/load?name=${encodeURIComponent(selected)}`,
      )
      setDraft(normalizeConfig(loaded))
      setName(selected)
      setFrame(0)
      setWrittenPaths([])
      setStatus(`Loaded ${selected}.`)
    } catch (error) {
      setStatus(`Load failed: ${(error as Error).message}`)
    }
  }

  const numeric = (control: AnimalControl) => {
    const [key, label, hint] = typeof control === 'string' ? [control] : control
    const spec = label ? { ...getSpec(key), label, hint } : getSpec(key)
    return <NumberControl key={key} spec={spec} value={draft[key]} onChange={(value) => update(key, value)} />
  }
  const rampFallback = sanitizeRamp(draft.ramp) !== draft.ramp.replace(/\s/g, '')
  const select = <K extends 'variety' | 'path' | 'theme' | 'fontFamily'>(
    key: K,
    label: string,
    options: readonly string[],
    format: (option: string) => string = (option) => option,
  ) => (
    <div className="lab-control">
      <label htmlFor={`ctl-${key}`}>{label}</label>
      <select id={`ctl-${key}`} value={config[key]} onChange={(e) => update(key, e.target.value as AsciiConfig[K])}>
        {options.map((option) => (
          <option key={option} value={option}>
            {format(option)}
          </option>
        ))}
      </select>
    </div>
  )

  return (
    <div className="lab">
      <aside className="lab-panel">
        <h1>ASCII animals lab</h1>

        <Section title="Animal">
          <div className="lab-control">
            <label htmlFor="ctl-animal">Animal</label>
            <select
              id="ctl-animal"
              value={config.animal}
              onChange={(e) => {
                const animal = e.target.value as AnimalId
                setDraft((prev) => ({ ...prev, ...ANIMALS[animal].defaults, animal }))
              }}
            >
              {Object.entries(ANIMALS).map(([id, model]) => (
                <option key={id} value={id}>
                  {model.label}
                </option>
              ))}
            </select>
          </div>
          {config.animal === 'koi' && select('variety', 'Variety', KOI_VARIETIES)}
          {ANIMALS[config.animal].controls.map(numeric)}
        </Section>

        <Section title="Flock">{SPEC_GROUPS.flock.map(({ key }) => numeric(key))}</Section>

        <Section title="Path">
          {select('path', 'Path', SWIM_PATHS)}
          {SPEC_GROUPS.path.map(({ key }) => numeric(key))}
        </Section>

        <Section title="Timing">{SPEC_GROUPS.timing.map(({ key }) => numeric(key))}</Section>

        <Section title="Grid & type">
          {SPEC_GROUPS.layout.map(({ key }) => numeric(key))}
          {select('fontFamily', 'Font', FONT_FAMILIES, (family) => family.split(',')[0].replaceAll('"', ''))}
        </Section>

        <Section title="Look">
          {select('theme', 'Theme', THEMES)}
          {SPEC_GROUPS.look.map(({ key }) => numeric(key))}
          <div className="lab-control">
            <label htmlFor="ctl-ramp">
              Skin glyphs <span className="lab-hint">bright skin → shadow</span>
            </label>
            <input
              id="ctl-ramp"
              className="lab-ramp"
              value={draft.ramp}
              spellCheck={false}
              onChange={(e) => update('ramp', e.target.value)}
            />
            {rampFallback && <p className="lab-warning">Needs 2+ distinct glyphs; using the default ramp.</p>}
          </div>
        </Section>

        <Section title="Save & load">
          <div className="lab-control">
            <label htmlFor="ctl-name">Name</label>
            <input id="ctl-name" value={name} spellCheck={false} onChange={(e) => setName(e.target.value)} />
            <button type="button" onClick={save}>
              Save
            </button>
          </div>
          <div className="lab-control">
            <label htmlFor="ctl-load">Saved</label>
            <select id="ctl-load" value={selected} onChange={(e) => setSelected(e.target.value)}>
              <option value="">{saved.length ? 'Choose…' : 'Nothing saved yet'}</option>
              {saved.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
            <button type="button" onClick={load} disabled={!selected}>
              Load
            </button>
          </div>
          <button type="button" onClick={() => setDraft(DEFAULT_CONFIG)}>
            Reset to defaults
          </button>
          <p className="lab-status" role="status">
            {status}
          </p>
          {writtenPaths.length > 0 && (
            <ul className="lab-paths">
              {writtenPaths.map((path) => (
                <li key={path}>
                  <code>{path}</code>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </aside>

      <main className="lab-stage">
        <div className="lab-transport">
          <button type="button" onClick={() => setPlaying((p) => !p)}>
            {playing ? 'Pause' : 'Play'}
          </button>
          <input
            type="range"
            aria-label="Frame"
            min={0}
            max={config.frameCount - 1}
            value={current}
            onChange={(e) => {
              setPlaying(false)
              setFrame(Number(e.target.value))
            }}
          />
          <span className="lab-readout">
            frame {current + 1}/{config.frameCount} · {(config.frameCount / config.fps).toFixed(2)}s loop ·{' '}
            {config.cols}×{config.rows} cells · {size.width}×{size.height}px
          </span>
        </div>
        <canvas ref={canvasRef} className="lab-preview" style={{ width: size.width, height: size.height }} />
      </main>
    </div>
  )
}
