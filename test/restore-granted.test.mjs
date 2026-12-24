import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('durante a oferta, restaurar a urgência preserva o ID e não revoga a vez', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.turn, null)

  const lia = room.request('Lia', 'media')
  room.request('Rui', 'media')
  room.request('Bia', 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia', 'Rui', 'Bia'])
  assert.equal(room.state.turn, null)

  const lowered = room.revise(lia, 'baixa')
  assert.equal(lowered.id, 1)
  assert.equal(lowered.version, 2)
  assert.equal(lowered.urgency, 'baixa')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia', 'Lia'])

  const offer = room.grant()
  assert.equal(offer.participant, 'Rui')
  assert.equal(offer.phase, 'granted')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia', 'Lia'])

  const restored = room.revise(lowered, 'media')
  assert.equal(restored.id, 1)
  assert.equal(restored.version, 3)
  assert.equal(restored.urgency, 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia', 'Bia'])
  assert.equal(room.state.turn, offer)
  assert.equal(room.state.turn.phase, 'granted')
  assert.equal(room.grant(), null)
  assert.equal(room.revise(lia, 'alta'), null)
  assert.equal(room.withdraw(lia), false)
  assert.equal(room.revise(lowered, 'alta'), null)
  assert.equal(room.withdraw(lowered), false)

  const speaking = room.start(offer)
  assert.equal(speaking.participant, 'Rui')
  room.yieldTurn(speaking)
  for (const name of ['Lia', 'Bia']) {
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
  assert.equal(room.events[7].type, 'granted')
  assert.equal(room.events[7].participant, 'Rui')
  assert.equal(room.events[8].type, 'revised')
  assert.equal(room.events[8].participant, 'Lia')
  assert.equal(room.events[8].id, 1)
  assert.equal(room.events[8].version, 3)
  assert.equal(room.events[8].urgency, 'media')
  assert.equal(room.events[8].seq, 9)
  assert.equal(room.events[9].type, 'started')
  assert.equal(room.events[9].participant, 'Rui')
  assert.equal(room.events.length, 17)
})
