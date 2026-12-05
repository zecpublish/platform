import { execFileSync, spawn } from 'node:child_process'
import { existsSync, watch } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const board = fileURLToPath(new URL('.', import.meta.url))
const renderer = resolve(process.env.FIGMA_LIVE_ROOT || resolve(board, '../../../../../../design/react-designapp/tools/figma-live'))
const hot = resolve(renderer, 'live/hot.mjs')
if (!existsSync(hot)) {
  throw new Error('Set FIGMA_LIVE_ROOT to the react-designapp/tools/figma-live directory.')
}

function buildSnapshot() {
  execFileSync(process.execPath, [resolve(board, 'build.mjs')], { stdio: 'inherit' })
}

// Watch the directory so editor saves that replace a source file stay visible.
let timer
const inputs = new Set(['loom.config.ts', 'loom.tokens.ts', 'preview.tsx', 'figma-icon.tsx', 'figma-layout.jsx', 'build.mjs'])
function queueBuild() {
  clearTimeout(timer)
  timer = setTimeout(() => {
    try {
      buildSnapshot()
    } catch {
      console.error('Snapshot build failed. Waiting for the next edit.')
    }
  }, 100)
}
const watchers = [
  watch(resolve(board, '../../web/components/ui/qrcode'), (_, name) => { if (!name || /\.tsx?$/.test(name)) queueBuild() }),
  watch(board, (_, name) => { if (!name || name.endsWith('.loom.tsx') || inputs.has(name)) queueBuild() }),
  watch(resolve(board, '../../web/components/board-ui'), (_, name) => { if (!name || /\.tsx?$/.test(name)) queueBuild() }),
]

buildSnapshot()
const bridge = spawn(process.execPath, [hot, resolve(board, 'live.ts')], { stdio: 'inherit' })
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => bridge.kill(signal))
}
bridge.once('exit', (code, signal) => {
  watchers.forEach(watcher => watcher.close())
  clearTimeout(timer)
  process.exitCode = code ?? (signal === 'SIGINT' || signal === 'SIGTERM' ? 0 : 1)
})
