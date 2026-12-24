import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('start repetido sobre o turno ativo devolve null sem novo evento', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.turn, null)

  room.request('Lia', 'media')
  room.request('Rui', 'media')
  room.request('Bia', 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia', 'Rui', 'Bia'])
  assert.equal(room.state.turn, null)

  const offer = room.grant()
  const active = room.start(offer)
  assert.equal(active.participant, 'Lia')
  assert.equal(active.phase, 'active')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.events.length, 8)
  assert.equal(room.events[7].type, 'started')
  assert.equal(room.events[7].participant, 'Lia')
  assert.equal(room.events[7].seq, 8)

  assert.equal(room.start(active), null)
  assert.equal(room.state.turn, active)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.events.length, 8)
  assert.equal(room.events.filter((e) => e.type === 'started' && e.participant === 'Lia').length, 1)

  assert.equal(room.yieldTurn(active), true)
  for (const name of ['Rui', 'Bia']) {
    const next = room.grant()
    assert.equal(next.participant, name)
    room.yieldTurn(room.start(next))
  }

  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.state.impressions.Lia, 'discordo')
  assert.equal(room.state.impressions.Rui, 'faltam dados')
  assert.equal(room.state.impressions.Bia, 'posso esperar')
  assert.equal(room.events.length, 15)
})
