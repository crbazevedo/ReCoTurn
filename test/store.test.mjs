import test from 'node:test'
import assert from 'node:assert/strict'
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Room } from '../src/room.mjs'
import { append, loadRoom } from '../src/store.mjs'
import { openOficinaRoom } from '../src/oficina-adapter.mjs'

test('0.1.47: ida e volta JSONL com acento, \\n e continuidade returnExpired + granted', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-store-'))
  const file = join(dir, 'room.jsonl')
  const members = ['Lia', 'Rui', 'Bia']
  try {
    const r1 = loadRoom(file, members)
    r1.subscribe((ev) => append(file, ev))
    r1.impress('Lia', 'atenção\nsegunda linha')
    const rui = r1.request('Rui', 'media')
    r1.revise(rui, 'alta')
    const active = r1.start(r1.grant(), { returnTo: 'Lia' })
    r1.yieldTurn(active)
    r1.request('Bia', 'media')

    const r2 = loadRoom(file, members)
    assert.deepEqual(r2.state, r1.state)
    assert.deepEqual(r2.events, r1.events)

    r2.subscribe((ev) => append(file, ev))
    r2.grant() // returnExpired + granted

    const r3 = loadRoom(file, members)
    assert.deepEqual(r3.state, r2.state)
    assert.deepEqual(r3.events, r2.events)
    assert.equal(r3.events.some((e) => e.type === 'returnExpired'), true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('0.1.47: queda em qualquer byte trunca apenas cauda sem \\n e permite novo append', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-crash-'))
  const members = ['Lia', 'Rui', 'Bia']
  try {
    const base = join(dir, 'base.jsonl')
    const src = new Room(members)
    src.subscribe((ev) => append(base, ev))
    src.impress('Lia', 'ação')
    const active = src.start(src.request('Rui', 'media') && src.grant(), { returnTo: 'Lia' })
    src.yieldTurn(active)
    src.request('Bia', 'media')
    src.grant()

    const full = readFileSync(base)
    for (let cut = 0; cut <= full.length; cut += 1) {
      const f = join(dir, `cut-${cut}.jsonl`)
      const slice = full.subarray(0, cut)
      writeFileSync(f, slice)
      const lastNl = slice.lastIndexOf(0x0a)
      const expectedLines = lastNl === -1 ? 0 : slice.subarray(0, lastNl).toString('utf8').split('\n').filter(Boolean).length

      const loaded = loadRoom(f, members)
      assert.equal(loaded.events.length, expectedLines)

      loaded.subscribe((ev) => append(f, ev))
      loaded.impress('Bia', 'pos-crash')
      const reloaded = loadRoom(f, members)
      assert.equal(reloaded.events.length, expectedLines + 1)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('0.1.47: corrupção confirmada lança sem modificar o arquivo (mesmo com cauda parcial)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-bad-'))
  try {
    const f = join(dir, 'corrupt.jsonl')
    const raw = '{"seq":1,"type":"impressed","participant":"Lia","text":"ok"}\n{nao-json}\n{"seq":3,"parcial'
    writeFileSync(f, raw)
    assert.throws(() => loadRoom(f, ['Lia']))
    assert.equal(readFileSync(f, 'utf8'), raw)

    const gap = join(dir, 'gap.jsonl')
    const gapRaw = '{"seq":1,"type":"impressed","participant":"Lia","text":"ok"}\n{"seq":3,"type":"impressed","participant":"Lia","text":"pulo"}\n'
    writeFileSync(gap, gapRaw)
    assert.throws(() => loadRoom(gap, ['Lia']), RangeError)
    assert.equal(readFileSync(gap, 'utf8'), gapRaw)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('0.1.47: falha de I/O é capturada na receita e retomada com fromSeq sem lacuna/duplicata', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-io-'))
  const sub = join(dir, 'missing')
  const file = join(sub, 'room.jsonl')
  const members = ['Lia']
  try {
    const room = loadRoom(file, members)
    let falha = null
    const persist = (ev) => {
      if (falha) return
      try { append(file, ev) } catch (e) { falha = e }
    }
    room.subscribe(persist)
    room.impress('Lia', 'primeira')
    assert.ok(falha)
    room.impress('Lia', 'segunda')

    mkdirSync(sub, { recursive: true })
    const n = loadRoom(file, members).events.length
    falha = null
    room.subscribe(persist, { fromSeq: n + 1 })

    const disk = loadRoom(file, members)
    assert.deepEqual(disk.events, room.events)
    assert.deepEqual(disk.state, room.state)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

const emPasta = (fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-rct15-'))
  try { fn(join(dir, 'room.jsonl'), dir) } finally { rmSync(dir, { recursive: true, force: true }) }
}
const recusa = (file, fn, erro) => {
  const antes = readFileSync(file)
  assert.throws(fn, erro)
  assert.deepEqual(readFileSync(file), antes, 'recusa não altera bytes')
}
const ev = (seq, text = 'x') => ({ seq, type: 'impressed', participant: 'Lia', text })

test('RCT-15: sessão atrasada é recusada, recarrega e volta a gravar', () => emPasta((file) => {
  const a = openOficinaRoom(['Lia', 'Rui'], file)
  const b = openOficinaRoom(['Lia', 'Rui'], file)
  a.room.room.impress('Lia', 'primeira')
  assert.equal(a.sync(), 1)
  b.room.room.impress('Rui', 'atrasada 1')
  b.room.room.impress('Rui', 'atrasada 2')
  for (let i = 0; i < 2; i += 1) recusa(file, () => b.sync(), RangeError)
  assert.equal(b.persistedCount, 0)
  const nova = openOficinaRoom(['Lia', 'Rui'], file)
  assert.deepEqual(nova.room.events, a.room.events)
  nova.room.room.impress('Rui', 'refeita')
  assert.equal(nova.sync(), 1)
  assert.equal(loadRoom(file, ['Lia', 'Rui']).events.length, 2)
}))

test('RCT-15: log vazio só aceita seq 1 e linhas vazias finais são ignoradas', () => emPasta((file) => {
  for (const vazio of ['', '\n', '\n'.repeat(9000)]) {
    writeFileSync(file, vazio)
    recusa(file, () => append(file, ev(2)), RangeError)
    append(file, ev(1))
    assert.equal(loadRoom(file, ['Lia']).events.length, 1)
  }
  appendFileSync(file, '\n'.repeat(4096))
  recusa(file, () => append(file, ev(1)), RangeError)
  append(file, ev(2))
  assert.equal(loadRoom(file, ['Lia']).events.length, 2)
}))

test('RCT-15: final incompleto ou ilegível é recusado sem alterar bytes', () => emPasta((file) => {
  writeFileSync(file, JSON.stringify(ev(1)) + '\n{"seq":2,"par')
  recusa(file, () => append(file, ev(2)), /linha incompleta/)
  loadRoom(file, ['Lia'])
  append(file, ev(2))
  for (const ruim of ['{nao-json}', 'null', '{}', '{"seq":"2"}', '{"seq":0}']) {
    writeFileSync(file, ruim + '\n')
    recusa(file, () => append(file, ev(1)), /ilegível/)
  }
}))

test('RCT-15: última linha maior que o bloco de leitura, com acentos', () => emPasta((file) => {
  for (const [i, n] of [4000, 4096, 5000, 20000].entries()) append(file, ev(i + 1, 'ção'.repeat(n)))
  append(file, ev(5))
  recusa(file, () => append(file, ev(5)), RangeError)
}))

test('RCT-15: sync que falha no meio continua do ponto certo', () => emPasta((file, dir) => {
  const longe = join(dir, 'depois', 'room.jsonl')
  const s = openOficinaRoom(['Lia'], longe)
  for (const t of ['um', 'dois', 'três']) s.room.room.impress('Lia', t)
  assert.throws(() => s.sync(), { code: 'ENOENT' })
  assert.equal(s.persistedCount, 0)
  mkdirSync(join(dir, 'depois'))

  // The second event fails before anything is written.
  const original = JSON.stringify
  let n = 0
  JSON.stringify = (...args) => { if ((n += 1) === 2) throw new Error('falha simulada'); return original(...args) }
  try { assert.throws(() => s.sync(), /falha simulada/) } finally { JSON.stringify = original }
  assert.equal(s.persistedCount, 1)
  assert.equal(s.sync(), 2)
  assert.deepEqual(loadRoom(longe, ['Lia']).events, s.room.events)
}))

test('RCT-15: evento já no log com o cursor atrás é recusado até reabrir', () => emPasta((file) => {
  const s = openOficinaRoom(['Lia'], file)
  s.room.room.impress('Lia', 'um')
  append(file, s.room.events[0]) // same state as a write whose flush then failed
  recusa(file, () => s.sync(), RangeError)
  assert.equal(openOficinaRoom(['Lia'], file).persistedCount, 1)
}))
