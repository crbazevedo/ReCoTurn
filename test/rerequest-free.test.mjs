import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('com a sala livre, retirar e pedir de novo cria ID novo e perde o lugar', () => {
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

  assert.equal(room.withdraw(lia), true)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.state.turn, null)

  room.impress('Lia', 'tenho um dado novo')
  assert.equal(room.state.impressions.Lia, 'tenho um dado novo')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.state.turn, null)

  const again = room.request('Lia', 'media')
  assert.equal(again.id, 4)
  assert.equal(again.version, 1)
  assert.equal(again.urgency, 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia', 'Lia'])
  assert.equal(room.state.turn, null)
  assert.equal(room.revise(lia, 'alta'), null)
  assert.equal(room.withdraw(lia), false)
  assert.equal(room.request('Lia', 'media'), null)

  for (const name of ['Rui', 'Bia', 'Lia']) {
    const next = room.grant()
    assert.equal(next.participant, name)
    room.yieldTurn(room.start(next))
  }
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.state.impressions.Lia, 'tenho um dado novo')
  assert.equal(room.events[6].type, 'withdrawn')
  assert.equal(room.events[6].participant, 'Lia')
  assert.equal(room.events[6].id, 1)
  assert.equal(room.events[7].type, 'impressed')
  assert.equal(room.events[7].participant, 'Lia')
  assert.equal(room.events[7].text, 'tenho um dado novo')
  assert.equal(room.events[8].type, 'requested')
  assert.equal(room.events[8].participant, 'Lia')
  assert.equal(room.events[8].id, 4)
  assert.equal(room.events[8].version, 1)
  assert.equal(room.events[8].urgency, 'media')
  assert.equal(room.events[9].type, 'granted')
  assert.equal(room.events.length, 18)
})

test('com a fila vazia, o pedido novo recebe ID 2 e só o grant seguinte dá a vez', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  const lia = room.request('Lia', 'media')
  assert.equal(room.withdraw(lia), true)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.grant(), null)
  assert.equal(room.state.turn, null)

  const again = room.request('Lia', 'media')
  assert.equal(again.id, 2)
  assert.equal(again.version, 1)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia'])
  assert.equal(room.state.turn, null)

  const offer = room.grant()
  assert.equal(offer.participant, 'Lia')
  assert.equal(offer.id, 2)
  room.yieldTurn(room.start(offer))
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.events.length, 6)
})
