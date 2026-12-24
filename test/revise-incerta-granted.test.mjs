import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('durante a oferta, revisar para incerta preserva o ID e não revoga a vez', () => {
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
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.state.turn, offer)

  const revised = room.revise(rui, 'incerta')
  assert.equal(revised.id, 2)
  assert.equal(revised.version, 2)
  assert.equal(revised.urgency, 'incerta')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia', 'Rui'])
  assert.equal(room.state.turn, offer)
  assert.equal(room.state.turn.phase, 'granted')
  assert.equal(room.grant(), null)
  assert.equal(room.revise(rui, 'media'), null)
  assert.equal(room.withdraw(rui), false)

  const active = room.start(offer)
  assert.equal(active.participant, 'Lia')
  assert.equal(active.phase, 'active')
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
  assert.equal(room.events[6].type, 'granted')
  assert.equal(room.events[6].participant, 'Lia')
  assert.equal(room.events[6].phase, 'granted')
  assert.equal(room.events[6].seq, 7)
  assert.equal(room.events[7].type, 'revised')
  assert.equal(room.events[7].participant, 'Rui')
  assert.equal(room.events[7].id, 2)
  assert.equal(room.events[7].version, 2)
  assert.equal(room.events[7].urgency, 'incerta')
  assert.equal(room.events[7].seq, 8)
  assert.equal(room.events[8].type, 'started')
  assert.equal(room.events[8].participant, 'Lia')
  assert.equal(room.events[8].phase, 'active')
  assert.equal(room.events[8].seq, 9)
  assert.equal(room.events.length, 16)
})
