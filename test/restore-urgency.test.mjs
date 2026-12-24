import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('com a sala livre, restaurar a urgência preserva o ID e recupera o lugar', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])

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
  assert.equal(room.state.turn, null)

  const restored = room.revise(lowered, 'media')
  assert.equal(restored.id, 1)
  assert.equal(restored.version, 3)
  assert.equal(restored.urgency, 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia', 'Rui', 'Bia'])
  assert.equal(room.state.turn, null)
  assert.equal(room.revise(lia, 'alta'), null)
  assert.equal(room.withdraw(lia), false)
  assert.equal(room.revise(lowered, 'alta'), null)
  assert.equal(room.withdraw(lowered), false)

  for (const name of ['Lia', 'Rui', 'Bia']) {
    const next = room.grant()
    assert.equal(next.participant, name)
    room.yieldTurn(room.start(next))
  }
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.state.impressions.Lia, 'discordo')
  assert.equal(room.events[6].type, 'revised')
  assert.equal(room.events[6].participant, 'Lia')
  assert.equal(room.events[6].id, 1)
  assert.equal(room.events[6].version, 2)
  assert.equal(room.events[6].urgency, 'baixa')
  assert.equal(room.events[7].type, 'revised')
  assert.equal(room.events[7].participant, 'Lia')
  assert.equal(room.events[7].id, 1)
  assert.equal(room.events[7].version, 3)
  assert.equal(room.events[7].urgency, 'media')
  assert.equal(room.events.length, 17)
})
