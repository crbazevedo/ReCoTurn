import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.30: revisar de incerta para media durante a oferta preserva ID, reordena fila e mantém oferta', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])

  room.request('Lia', 'media')
  const rui = room.request('Rui', 'incerta')
  room.request('Bia', 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia', 'Bia', 'Rui'])
  assert.equal(room.state.turn, null)

  const offer = room.grant()
  assert.equal(offer.participant, 'Lia')
  assert.equal(offer.phase, 'granted')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia', 'Rui'])

  const revised = room.revise(rui, 'media')
  assert.equal(revised.id, 2)
  assert.equal(revised.version, 2)
  assert.equal(revised.urgency, 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.state.turn, offer)
  assert.equal(room.state.turn.phase, 'granted')

  assert.equal(room.grant(), null)
  assert.equal(room.revise(rui, 'baixa'), null)
  assert.equal(room.withdraw(rui), false)

  const active = room.start(offer)
  assert.equal(room.state.turn, active)
  assert.equal(active.phase, 'active')
  room.yieldTurn(active)

  const ruiOffer = room.grant()
  const ruiTurn = room.start(ruiOffer)
  assert.equal(ruiTurn.participant, 'Rui')
  assert.equal(ruiTurn.version, 2)
  room.yieldTurn(ruiTurn)

  const biaOffer = room.grant()
  const biaTurn = room.start(biaOffer)
  assert.equal(biaTurn.participant, 'Bia')
  room.yieldTurn(biaTurn)

  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.events.length, 16)
  assert.equal(room.events[4].type, 'requested')
  assert.equal(room.events[4].seq, 5)
  assert.equal(room.events[4].id, 2)
  assert.equal(room.events[4].version, 1)
  assert.equal(room.events[4].urgency, 'incerta')
  assert.equal(room.events[6].type, 'granted')
  assert.equal(room.events[6].seq, 7)
  assert.equal(room.events[7].type, 'revised')
  assert.equal(room.events[7].seq, 8)
  assert.equal(room.events[7].id, 2)
  assert.equal(room.events[7].version, 2)
  assert.equal(room.events[7].urgency, 'media')
})
