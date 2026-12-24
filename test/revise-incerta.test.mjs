import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('com a sala livre, revisar para incerta preserva o ID e fica entre media e baixa', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.turn, null)

  const lia = room.request('Lia', 'baixa')
  const rui = room.request('Rui', 'media')
  room.request('Bia', 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia', 'Lia'])
  assert.equal(room.state.turn, null)

  const revised = room.revise(rui, 'incerta')
  assert.equal(revised.id, 2)
  assert.equal(revised.version, 2)
  assert.equal(revised.urgency, 'incerta')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia', 'Rui', 'Lia'])
  assert.equal(room.state.turn, null)
  assert.equal(room.revise(rui, 'alta'), null)
  assert.equal(room.withdraw(rui), false)

  for (const name of ['Bia', 'Rui', 'Lia']) {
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
  assert.equal(room.events[6].type, 'revised')
  assert.equal(room.events[6].participant, 'Rui')
  assert.equal(room.events[6].id, 2)
  assert.equal(room.events[6].version, 2)
  assert.equal(room.events[6].urgency, 'incerta')
  assert.equal(room.events[6].seq, 7)
  assert.equal(room.events[7].type, 'granted')
  assert.equal(room.events[7].participant, 'Bia')
  assert.equal(room.events[7].seq, 8)
  assert.equal(room.events.length, 16)
  assert.equal(lia.id, 1)
})
