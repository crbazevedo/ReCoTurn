import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Room } from '../src/room.mjs'

test('0.1.43: subscribe replica em tempo real inclusive returnExpired + granted', () => {
  const members = ['Lia', 'Rui', 'Bia']
  const src = new Room(members)
  const replica = new Room(members)
  const received = []
  const off = src.subscribe((ev) => {
    received.push(ev)
    replica.apply(ev)
  })

  src.impress('Lia', 'faltam dados')
  const rui = src.request('Rui', 'media')
  src.revise(rui, 'alta')
  const active = src.start(src.grant(), { returnTo: 'Lia' })
  src.yieldTurn(active)
  src.request('Bia', 'media')
  src.grant() // emits returnExpired + granted

  assert.deepEqual(replica.state, src.state)
  assert.deepEqual(replica.events, src.events)
  assert.equal(received.length, src.events.length)

  off()
  src.impress('Bia', 'depois do off')
  assert.equal(received.length, src.events.length - 1)
})

test('0.1.43: erro de listener não quebra a sala nem impede outros listeners', () => {
  const room = new Room(['Lia'])
  const seen = []
  const failed = []
  const boom = new Error('boom')
  room.subscribe(() => { throw boom }, { onError: (err, ev) => failed.push([err, ev.seq]) })
  room.subscribe((ev) => seen.push(ev.seq))
  room.request('Lia', 'media')
  assert.deepEqual(seen, [1])
  assert.deepEqual(failed, [[boom, 1]])
  assert.equal(room.state.queue.length, 1)
})

test('RCT-26: sem onError, ou com onError que lança, o erro vira um aviso do processo', async () => {
  const room = new Room(['Lia'])
  const seen = []
  const warned = []
  const note = (w) => { if (w.name === 'ReCoTurnListenerError') warned.push(w.message.split(': ')[1]) }
  process.on('warning', note)
  room.subscribe(() => { throw new Error('sem handler') })
  room.subscribe(() => { throw new Error('x') }, { onError: () => { throw new Error('handler falhou') } })
  room.subscribe(async () => { throw new Error('async sem handler') })
  room.subscribe(() => { throw new Error('y') }, { onError: async () => { throw new Error('handler async falhou') } })
  room.subscribe(() => { throw Object.create(null) })
  room.subscribe((ev) => seen.push(ev.seq))
  assert.ok(room.request('Lia', 'media'))
  await new Promise((r) => setTimeout(r, 20))
  process.off('warning', note)
  assert.deepEqual(warned.sort(), ['async sem handler', 'handler async falhou', 'handler falhou', 'sem handler', 'the error cannot be shown as text'])
  assert.deepEqual(seen, [1])
  assert.equal(room.state.queue.length, 1)
})

test('RCT-26: erro no catch-up chega ao onError e onError inválido é recusado', () => {
  const room = new Room(['Lia'])
  room.impress('Lia', 'um')
  room.impress('Lia', 'dois')
  const failed = []
  room.subscribe(() => { throw new Error('boom') }, { fromSeq: 1, onError: (_, ev) => failed.push(ev.seq) })
  assert.deepEqual(failed, [1, 2])
  assert.throws(() => room.subscribe(() => {}, { onError: 'x' }), TypeError)
})

test('RCT-26: o exemplo do README que grava eventos percebe a recusa', () => {
  const root = new URL('../', import.meta.url)
  const readme = readFileSync(new URL('README.md', root), 'utf8')
  const example = [...readme.matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]).find((code) => code.includes('append(file'))
  // Outra sessão grava depois do loadRoom do exemplo, que fica atrasado.
  const stale = example
    .replaceAll("'./src/", `'${new URL('src/', root)}`)
    .replace('room.impress(', "append(file, { seq: 1, type: 'impressed', participant: 'Human', text: 'outra' })\nroom.impress(")
  const dir = mkdtempSync(join(tmpdir(), 'rc-rct26-'))
  try {
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', stale], { cwd: dir, encoding: 'utf8' })
    assert.notEqual(run.status, 0)
    assert.match(run.stderr, /Sequência inválida/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('0.1.43: apply recusa salto de ID, version adulterada e returnExpired com fila vazia', () => {
  const r = new Room(['Lia', 'Rui'])
  assert.throws(() => r.apply({ seq: 1, type: 'requested', participant: 'Lia', urgency: 'media', id: 50, version: 1 }), RangeError)
  r.request('Rui', 'media')
  const active = r.start(r.grant(), { returnTo: 'Lia' })
  r.yieldTurn(active)
  assert.throws(() => r.apply({ seq: 5, type: 'returnExpired', participant: 'Rui', id: 1, version: 1, returnTo: 'Lia' }), RangeError)
  assert.throws(() => r.apply({ seq: 5, type: 'returnResolved', participant: 'Rui', id: 1, version: 99, returnTo: 'Lia', relevant: true }), RangeError)
})
