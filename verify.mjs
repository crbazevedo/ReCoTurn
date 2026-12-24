#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Room } from './src/room.mjs'
import { append, loadRoom } from './src/store.mjs'

function runStep(name, cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8' })
  if (r.status !== 0) {
    console.error(`[FAIL] ${name}\n${r.stderr || r.stdout}`)
    process.exit(1)
  }
  console.log(`[PASS] ${name}`)
}

// 1. Full unit test suite
runStep('unit tests (package scripts.test)', process.execPath, ['--run', 'test'])

// 2. Live replay + JSONL persistence round-trip smoke
const dir = mkdtempSync(join(tmpdir(), 'rc-verify-'))
const file = join(dir, 'room.jsonl')
try {
  const members = ['Lia', 'Rui', 'Bia']
  const src = new Room(members)
  src.subscribe((ev) => append(file, ev))
  src.impress('Lia', 'verify replay')
  const active = src.start(src.request('Rui', 'media') && src.grant(), { returnTo: 'Lia' })
  src.yieldTurn(active)
  src.request('Bia', 'media')
  src.grant() // returnExpired + granted

  const loaded = loadRoom(file, members)
  if (JSON.stringify(loaded.state) !== JSON.stringify(src.state) || JSON.stringify(loaded.events) !== JSON.stringify(src.events)) {
    throw new Error('Replay/persistence mismatch')
  }
  console.log(`[PASS] replay + JSONL persistence (${loaded.events.length} events)`)
} finally {
  rmSync(dir, { recursive: true, force: true })
}

// 3. Example CLI smoke
runStep('example:from-events', process.execPath, ['examples/example-from-events.mjs'])
runStep('example:return-expired', process.execPath, ['examples/example-return-expired.mjs'])
runStep('example:stale-session', process.execPath, ['examples/example-stale-session.mjs'])

// 4. Subpath exports & openOficinaRoom persistence round-trip (RCT-14)
const rct14Dir = mkdtempSync(join(tmpdir(), 'rc-verify-rct14-'))
const rct14File = join(rct14Dir, 'oficina.jsonl')
try {
  const { openOficinaRoom } = await import('./src/oficina-adapter.mjs')
  const opened = openOficinaRoom(['Lia', 'Rui'], rct14File)
  opened.room.room.impress('Lia', 'persist me')
  const written = opened.sync()
  if (written !== 1) throw new Error(`Expected 1 written event, got ${written}`)
  const reopened = openOficinaRoom(['Lia', 'Rui'], rct14File)
  if (reopened.persistedCount !== 1 || reopened.room.state.impressions.Lia !== 'persist me') {
    throw new Error('openOficinaRoom recovery mismatch')
  }
  console.log('[PASS] openOficinaRoom persistence + recovery')
} finally {
  rmSync(rct14Dir, { recursive: true, force: true })
}

console.log('ReCoTurn 0.1.49 verify: ALL CHECKS PASSED')
