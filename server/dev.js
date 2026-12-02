import { spawn } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const environment = { ...process.env, NODE_ENV: process.env.NODE_ENV || 'development' }
const processes = [
  spawn(process.execPath, [resolve(root, 'server/index.js')], { cwd: root, env: environment, stdio: 'inherit' }),
  spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js')], { cwd: root, env: environment, stdio: 'inherit' }),
]
let stopping = false

function stop(exitCode = 0) {
  if (stopping) return
  stopping = true
  for (const child of processes) {
    if (child.exitCode === null) child.kill()
  }
  process.exitCode = exitCode
}

for (const child of processes) {
  child.on('error', (error) => {
    console.error('Gagal menjalankan layanan pengembangan:', error)
    stop(1)
  })
  child.on('exit', (code) => {
    if (!stopping) stop(code || 0)
  })
}

process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
