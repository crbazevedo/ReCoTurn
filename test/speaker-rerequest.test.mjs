import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('depois de falar, o titular só volta à fila com pedido novo e ID novo', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])

  const lia = room.request('Lia', 'media')
  room.request('Rui', 'media')
  room.request('Bia', 'media')
  const offer = room.grant()
  const active = room.start(offer)
  assert.equal(active.participant, 'Lia')
  assert.equal(active.phase, 'active')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.state.turn, active)

  room.impress('Lia', 'tenho mais um ponto')
  assert.equal(room.state.impressions.Lia, 'tenho mais um ponto')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.state.turn, active)
  assert.equal(room.state.pendingReturn, null)

  const eventsBefore = room.events.length
  assert.equal(room.request('Lia', 'media'), null)
  assert.equal(room.events.length, eventsBefore)
  assert.equal(room.state.turn, active)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.grant(), null)
  assert.equal(room.state.turn, active)

  assert.equal(room.yieldTurn(active), true)
  assert.equal(room.state.turn, null)
  assert.equal(room.state.pendingReturn, null)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])

  const again = room.request('Lia', 'media')
  assert.equal(again.id, 4)
  assert.equal(again.version, 1)
  assert.deepEqual(room.state.queue.map((r) => [r.participant, r.id]), [['Rui', 2], ['Bia', 3], ['Lia', 4]])
  assert.equal(room.state.turn, null)
  assert.equal(room.request('Lia', 'media'), null)
  assert.equal(room.revise(lia, 'alta'), null)
  assert.equal(room.withdraw(lia), false)
  assert.equal(room.yieldTurn(active), false)

  for (const name of ['Rui', 'Bia', 'Lia']) {
    const next = room.grant()
    assert.equal(next.participant, name)
    const turn = room.start(next)
    if (name === 'Lia') assert.equal(room.yieldTurn(active), false)
    room.yieldTurn(turn)
  }
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.impressions.Lia, 'tenho mais um ponto')
  const liaRerequests = room.events.filter((e) => e.type === 'requested' && e.participant === 'Lia' && e.id === 4)
  assert.equal(liaRerequests.length, 1)
  assert.equal(liaRerequests[0].seq, 11)
  assert.equal(room.events.length, 20)
})
