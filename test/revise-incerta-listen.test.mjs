import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('durante a fala, revisar para incerta preserva o ID e não interrompe o turno', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.turn, null)

  room.request('Lia', 'media')
  const rui = room.request('Rui', 'media')
  room.request('Bia', 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia', 'Rui', 'Bia'])
  assert.equal(room.state.turn, null)

  const offer = room.grant()
  assert.equal(offer.participant, 'Lia')
  assert.equal(offer.phase, 'granted')
  const active = room.start(offer)
  assert.equal(active.participant, 'Lia')
  assert.equal(active.phase, 'active')
  assert.equal(room.state.turn, active)
  assert.notEqual(room.state.turn, offer)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])

  const revised = room.revise(rui, 'incerta')
  assert.equal(revised.id, 2)
  assert.equal(revised.version, 2)
  assert.equal(revised.urgency, 'incerta')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia', 'Rui'])
  assert.equal(room.state.turn, active)
  assert.equal(room.state.turn.phase, 'active')
  assert.equal(room.grant(), null)
  assert.equal(room.revise(rui, 'media'), null)
  assert.equal(room.withdraw(rui), false)

  room.yieldTurn(active)

  for (const name of ['Bia', 'Rui']) {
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
  assert.equal(room.events[7].type, 'started')
  assert.equal(room.events[7].participant, 'Lia')
  assert.equal(room.events[7].phase, 'active')
  assert.equal(room.events[7].seq, 8)
  assert.equal(room.events[8].type, 'revised')
  assert.equal(room.events[8].participant, 'Rui')
  assert.equal(room.events[8].id, 2)
  assert.equal(room.events[8].version, 2)
  assert.equal(room.events[8].urgency, 'incerta')
  assert.equal(room.events[8].seq, 9)
  assert.equal(room.events.length, 16)
})
