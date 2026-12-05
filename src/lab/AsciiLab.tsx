/**
 * Dev-only dial-in tool for parametric ASCII animals. Every control re-renders the
 * preview at its shipping size; Save writes frames + config into src/ascii via the
 * dev-server middleware in scripts/asciiLabPlugin.ts.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ANIMALS, renderFrame, renderFrames } from '../ascii/animals.ts'
import {
  DEFAULT_CONFIG,
  FONT_FAMILIES,
  SPEC_GROUPS,
  SWIM_PATHS,
  getSpec,
  normalizeConfig,
  sanitizeRamp,
  type AnimalId,
  type AsciiConfig,
  type NumericKey,
  type NumericSpec,
} from '../ascii/config.ts'

const API = '/__ascii-lab'
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Monospace advance width in em for a font stack, so cell aspect matches the browser. */
function measureCharWidth(fontFamily: string): number {
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return DEFAULT_CONFIG.charWidth
  ctx.font = `100px ${fontFamily}`
  return ctx.measureText('M'.repeat(10)).width / 1000
}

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
  const charWidth = useMemo(() => measureCharWidth(draft.fontFamily), [draft.fontFamily])
  const config = useMemo(() => normalizeConfig({ ...draft, charWidth }), [draft, charWidth])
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
  const text = useMemo(() => renderFrame(config, current), [config, current])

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
        body: JSON.stringify({ name, fps: config.fps, cols: config.cols, rows: config.rows, frames, config }),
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

  const numeric = (key: NumericKey) => (
    <NumberControl key={key} spec={getSpec(key)} value={draft[key]} onChange={(value) => update(key, value)} />
  )
  const rampFallback = sanitizeRamp(draft.ramp) !== draft.ramp.replace(/[\r\n\t]/g, '')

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
              onChange={(e) => update('animal', e.target.value as AnimalId)}
            >
              {Object.entries(ANIMALS).map(([id, model]) => (
                <option key={id} value={id}>
                  {model.label}
                </option>
              ))}
            </select>
          </div>
          {ANIMALS[config.animal].controls.map(numeric)}
        </Section>

        <Section title="Path">
          <div className="lab-control">
            <label htmlFor="ctl-path">Swim path</label>
            <select id="ctl-path" value={config.path} onChange={(e) => update('path', e.target.value as AsciiConfig['path'])}>
              {SWIM_PATHS.map((path) => (
                <option key={path} value={path}>
                  {path}
                </option>
              ))}
            </select>
          </div>
          {SPEC_GROUPS.path.map(({ key }) => numeric(key))}
        </Section>

        <Section title="Timing">{SPEC_GROUPS.timing.map(({ key }) => numeric(key))}</Section>

        <Section title="Grid & type">
          {SPEC_GROUPS.layout.map(({ key }) => numeric(key))}
          <div className="lab-control">
            <label htmlFor="ctl-font">Font</label>
            <select id="ctl-font" value={config.fontFamily} onChange={(e) => update('fontFamily', e.target.value)}>
              {FONT_FAMILIES.map((family) => (
                <option key={family} value={family}>
                  {family.split(',')[0].replaceAll('"', '')}
                </option>
              ))}
            </select>
          </div>
        </Section>

        <Section title="Tone">
          <div className="lab-control">
            <label htmlFor="ctl-ramp">
              Ramp <span className="lab-hint">empty → dense</span>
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
          {SPEC_GROUPS.tone.map(({ key }) => numeric(key))}
          <label className="lab-check">
            <input type="checkbox" checked={config.invert} onChange={(e) => update('invert', e.target.checked)} />
            Invert
          </label>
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
            {config.cols}×{config.rows}
          </span>
        </div>
        <pre
          className="lab-preview"
          style={{ fontFamily: config.fontFamily, fontSize: config.fontSize, lineHeight: config.lineHeight }}
        >
          {text}
        </pre>
      </main>
    </div>
  )
}
