/**
 * Dev-server-only endpoints for the ASCII animals lab (lab/ascii-animals.html):
 * save writes `src/ascii/<name>.json` (frames) and `src/ascii/<name>.config.json`
 * (control state); list and load reopen saved configs. Never part of a build.
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join, relative } from 'node:path'
import type { Plugin } from 'vite'

export const ASCII_LAB_API = '/__ascii-lab'
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const MAX_BODY_BYTES = 20 * 1024 * 1024

export function isValidName(name: unknown): name is string {
  return typeof name === 'string' && name.length <= 48 && NAME.test(name)
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += (chunk as Buffer).length
    if (size > MAX_BODY_BYTES) throw new Error('request body too large')
    chunks.push(chunk as Buffer)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

interface SaveBody {
  name: string
  /** The frames file contents (see src/ascii/format.ts). */
  data: Record<string, unknown>
  config: Record<string, unknown>
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

function isSaveBody(body: unknown): body is SaveBody {
  if (!isObject(body) || !isValidName(body.name) || !isObject(body.data) || !isObject(body.config)) return false
  const { data } = body
  const strings = (value: unknown) => Array.isArray(value) && value.length > 0 && value.every((v) => typeof v === 'string')
  return (
    data.name === body.name &&
    [data.fps, data.cols, data.rows].every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0) &&
    strings(data.frames) &&
    strings(data.inks) &&
    strings(data.fills)
  )
}

export function asciiLabPlugin(): Plugin {
  return {
    name: 'ascii-lab',
    apply: 'serve',
    configureServer(server) {
      const root = server.config.root
      const dir = join(root, 'src', 'ascii')

      server.middlewares.use(ASCII_LAB_API, async (req, res) => {
        try {
          const url = new URL(req.url ?? '/', 'http://localhost')

          if (req.method === 'GET' && url.pathname === '/list') {
            const files = await readdir(dir).catch(() => [])
            const names = files.filter((f) => f.endsWith('.config.json')).map((f) => f.slice(0, -'.config.json'.length))
            return send(res, 200, { names: names.sort() })
          }

          if (req.method === 'GET' && url.pathname === '/load') {
            const name = url.searchParams.get('name')
            if (!isValidName(name)) return send(res, 400, { error: 'invalid name' })
            const config = JSON.parse(await readFile(join(dir, `${name}.config.json`), 'utf8'))
            return send(res, 200, { config })
          }

          if (req.method === 'POST' && url.pathname === '/save') {
            const body = await readJson(req)
            if (!isSaveBody(body)) return send(res, 400, { error: 'invalid save payload' })
            const { name, data, config } = body
            await mkdir(dir, { recursive: true })
            const framesPath = join(dir, `${name}.json`)
            const configPath = join(dir, `${name}.config.json`)
            await writeFile(framesPath, `${JSON.stringify(data, null, 2)}\n`)
            await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`)
            return send(res, 200, { paths: [framesPath, configPath].map((p) => relative(root, p)) })
          }

          send(res, 404, { error: 'not found' })
        } catch (error) {
          send(res, 500, { error: error instanceof Error ? error.message : String(error) })
        }
      })
    },
  }
}
