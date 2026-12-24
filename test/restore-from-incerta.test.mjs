import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('com a sala livre, revisar de incerta para media preserva o ID e recupera o lugar', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.turn, null)

  room.request('Lia', 'media')
  const rui = room.request('Rui', 'incerta')
  room.request('Bia', 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia', 'Bia', 'Rui'])
  assert.equal(room.state.turn, null)
  assert.equal(rui.urgency, 'incerta')
  assert.equal(rui.version, 1)

  const revised = room.revise(rui, 'media')
  assert.equal(revised.id, 2)
  assert.equal(revised.version, 2)
  assert.equal(revised.urgency, 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia', 'Rui', 'Bia'])
  assert.equal(room.state.turn, null)
  assert.equal(room.revise(rui, 'alta'), null)
  assert.equal(room.withdraw(rui), false)

  for (const name of ['Lia', 'Rui', 'Bia']) {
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
  assert.equal(room.events[4].type, 'requested')
  assert.equal(room.events[4].participant, 'Rui')
  assert.equal(room.events[4].id, 2)
  assert.equal(room.events[4].version, 1)
  assert.equal(room.events[4].urgency, 'incerta')
  assert.equal(room.events[4].seq, 5)
  assert.equal(room.events[6].type, 'revised')
  assert.equal(room.events[6].participant, 'Rui')
  assert.equal(room.events[6].id, 2)
  assert.equal(room.events[6].version, 2)
  assert.equal(room.events[6].urgency, 'media')
  assert.equal(room.events[6].seq, 7)
  assert.equal(room.events.length, 16)
})
