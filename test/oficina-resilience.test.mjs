import test from 'node:test'
import assert from 'node:assert/strict'
import fs, { mkdtempSync, rmSync, writeSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadRoom } from '../src/store.mjs'
import { OficinaRoom, openOficinaRoom } from '../src/oficina-adapter.mjs'

const P = ['Lia', 'Rui', 'Bia']

test('RCT-17 C1: escrita que falha pela metade e novo sync deixam um log que carrega', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-rct17-'))
  const file = join(dir, 'room.jsonl')
  const real = fs.appendFileSync
  try {
    const s = openOficinaRoom(P, file)
    s.room.room.impress('Lia', 'um')
    s.room.room.impress('Lia', 'dois')
    let n = 0
    fs.appendFileSync = (fd, data, opts) => {
      if ((n += 1) === 2) { writeSync(fd, data.slice(0, 10)); throw new Error('disco cheio') }
      return real(fd, data, opts)
    }
    syncBuiltinESMExports()
    try { assert.throws(() => s.sync(), /disco cheio/) } finally { fs.appendFileSync = real; syncBuiltinESMExports() }
    s.sync()
    assert.deepEqual(loadRoom(file, P).events, s.room.events)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('RCT-17 C2: negotiateNext com returnTo inválido deixa a vez livre e o pedido na fila', async () => {
  const r = new OficinaRoom(P)
  r.register({ autor: 'Rui', impressao: { alvo: 'a', urgencia: 'alta' } }, { atitude: 'intervir' })
  await assert.rejects(() => r.negotiateNext(async () => ({ acao: 'ceder' }), { returnTo: 'Rui' }), RangeError)
  assert.equal(r.state.turn, null)
  assert.equal(r.state.queue.length, 1)
  const ok = await r.negotiateNext(async () => ({ acao: 'ceder' }))
  assert.equal(ok.granted, true)
})

test('RCT-17 C3: revise com token velho não diz "revised" com token nulo', () => {
  const r = new OficinaRoom(P)
  const a = { autor: 'Rui', impressao: { alvo: 'a', urgencia: 'media' } }
  r.register(a, { atitude: 'intervir' })
  r.room.revise(r.state.queue[0], 'alta') // outro caminho invalida o token guardado
  const res = r.register({ ...a, impressao: { ...a.impressao, urgencia: 'baixa' } }, { atitude: 'intervir' })
  assert.notEqual(res.action === 'revised' && res.token === null, true)
  assert.equal(res.action, 'revised')
  assert.equal(res.token.urgency, 'baixa')
})

test('RCT-17 C1: evento gravado por inteiro mas com erro no flush não trava os próximos sync', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-rct17-'))
  const file = join(dir, 'room.jsonl')
  const real = fs.appendFileSync
  try {
    const s = openOficinaRoom(P, file)
    s.room.room.impress('Lia', 'um')
    fs.appendFileSync = (fd, data) => { writeSync(fd, data); throw new Error('EIO') }
    syncBuiltinESMExports()
    try { assert.throws(() => s.sync(), /EIO/) } finally { fs.appendFileSync = real; syncBuiltinESMExports() }
    s.room.room.impress('Lia', 'dois')
    s.sync()
    assert.deepEqual(loadRoom(file, P).events, s.room.events)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('RCT-17 C2: returnTo nulo continua valendo como "sem retorno"', async () => {
  const r = new OficinaRoom(P)
  r.register({ autor: 'Rui', impressao: { alvo: 'a', urgencia: 'alta' } }, { atitude: 'intervir' })
  assert.equal((await r.negotiateNext(async () => ({ acao: 'ceder' }), { returnTo: null })).granted, true)
})

test('RCT-17 C3: retirar com token velho tira mesmo o pedido da fila', () => {
  const r = new OficinaRoom(P)
  const a = { autor: 'Rui', impressao: { alvo: 'a', urgencia: 'media' } }
  r.register(a, { atitude: 'intervir' })
  r.room.revise(r.state.queue[0], 'alta')
  assert.equal(r.register(a, { atitude: 'retirar' }).action, 'withdrawn')
  assert.equal(r.state.queue.length, 0)
  assert.equal(r.register(a, { atitude: 'intervir' }).action, 'requested')
})

test('RCT-17 C3: pedido já concedido ou retirado por outro caminho vira um pedido novo', () => {
  const r = new OficinaRoom(P)
  const a = { autor: 'Rui', impressao: { alvo: 'a', urgencia: 'media' } }
  r.register(a, { atitude: 'intervir' })
  r.room.withdraw(r.state.queue[0])
  const res = r.register(a, { atitude: 'intervir' })
  assert.equal(res.action, 'requested')
  assert.equal(r.state.queue.length, 1)
})

test('RCT-17 C3: pedidos que só diferem em maiúsculas não se confundem', () => {
  const r = new OficinaRoom(P)
  const a = { autor: 'Rui', impressao: { alvo: 'a', urgencia: 'baixa' } }
  r.register(a, { atitude: 'intervir' })
  r.room.request('Rui', 'alta', { topic: 'A' })
  r.register(a, { atitude: 'retirar' })
  assert.deepEqual(r.state.queue.map((q) => q.topic), ['A'])
})

test('RCT-17 C1: evento só conta como gravado depois de um flush que deu certo', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-rct17-'))
  const file = join(dir, 'room.jsonl')
  const real = { append: fs.appendFileSync, fsync: fs.fsyncSync }
  try {
    const s = openOficinaRoom(P, file)
    s.room.room.impress('Lia', 'um')
    fs.appendFileSync = (fd, data) => { writeSync(fd, data); throw new Error('EIO') }
    fs.fsyncSync = () => { throw new Error('EIO de novo') }
    syncBuiltinESMExports()
    try {
      assert.throws(() => s.sync(), /EIO/)
      assert.throws(() => s.sync(), /EIO de novo/)
      assert.equal(s.persistedCount, 0)
    } finally { fs.appendFileSync = real.append; fs.fsyncSync = real.fsync; syncBuiltinESMExports() }
    assert.equal(s.sync(), 1)
    assert.equal(loadRoom(file, P).events.length, 1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('RCT-17 C1: evento igual gravado por outra sessão continua sendo recusado', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-rct17-'))
  const file = join(dir, 'room.jsonl')
  try {
    const a = openOficinaRoom(P, file)
    const b = openOficinaRoom(P, file)
    a.room.room.impress('Lia', 'ok')
    b.room.room.impress('Lia', 'ok')
    assert.equal(b.sync(), 1)
    assert.throws(() => a.sync(), RangeError)
    assert.throws(() => a.sync(), RangeError)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('RCT-17 C1: falha antes de gravar não faz adotar o evento igual de outra sessão', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-rct17-'))
  const file = join(dir, 'room.jsonl')
  try {
    const a = openOficinaRoom(P, file)
    const b = openOficinaRoom(P, file)
    a.room.room.impress('Lia', 'ok')
    b.room.room.impress('Lia', 'ok')
    b.sync()
    fs.appendFileSync(file, '{"seq":2,') // b caiu no meio da gravação seguinte
    assert.throws(() => a.sync(), /linha incompleta/)
    loadRoom(file, P)
    assert.throws(() => a.sync(), RangeError)
    assert.equal(a.persistedCount, 0)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
