import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { append, loadRoom } from '../src/store.mjs'

// Duas sessões, uma de cada vez, no mesmo log. Gravações simultâneas não são suportadas.
const members = ['Lia', 'Rui', 'Bia']
const dir = mkdtempSync(join(tmpdir(), 'rc-stale-'))
const file = join(dir, 'room.jsonl')
// append é chamado direto: subscribe() engoliria a recusa.
const save = (room, from) => room.events.slice(from).forEach((ev) => append(file, ev))
const summary = (events) => events.map((e) => `${e.seq}:${e.type}:${e.participant}:${e.id}`)

try {
  const first = loadRoom(file, members)
  first.request('Lia', 'media')
  save(first, 0)

  const writer = loadRoom(file, members)
  const stale = loadRoom(file, members)

  writer.request('Rui', 'alta')
  writer.start(writer.grant())
  save(writer, 1)
  const written = readFileSync(file, 'utf8')

  stale.request('Bia', 'media') // não viu o que writer gravou
  assert.throws(() => save(stale, 1), { name: 'RangeError', message: /Sequência inválida: o log espera 5, recebeu 2/ })
  assert.equal(readFileSync(file, 'utf8'), written, 'a recusa não pode alterar o log')
  console.log('sessão velha recusada')

  // Depois da recusa, descartar a sala velha, reabrir e refazer o pedido.
  const reopened = loadRoom(file, members)
  assert.deepEqual(reopened.events, writer.events)
  assert.equal(reopened.state.turn.participant, 'Rui')
  const seen = reopened.events.length
  reopened.request('Bia', 'media')
  reopened.yieldTurn(reopened.state.turn)
  reopened.grant()
  save(reopened, seen)

  const final = loadRoom(file, members)
  assert.deepEqual(summary(final.events), [
    '1:requested:Lia:1',
    '2:requested:Rui:2',
    '3:granted:Rui:2',
    '4:started:Rui:2',
    '5:requested:Bia:3',
    '6:yielded:Rui:2',
    '7:granted:Lia:1'
  ])
  assert.deepEqual(final.state, reopened.state)
  assert.deepEqual(final.state.queue.map((r) => r.participant), ['Bia'])
  console.log(summary(final.events).join(' | '))
} finally {
  rmSync(dir, { recursive: true, force: true })
}
