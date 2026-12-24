import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.33: retirada válida durante janela pendingReturn remove pedido sem consumir retorno', () => {
  const room = new Room(['Lia', 'Rui', 'Bia', 'Caio'])
  room.request('Rui', 'media')
  const bia = room.request('Bia', 'media')
  room.request('Caio', 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia', 'Caio'])

  const offer = room.grant()
  const active = room.start(offer, { returnTo: 'Lia' })
  assert.equal(room.yieldTurn(active), true)
  assert.equal(room.state.turn, null)
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia', 'Caio'])

  assert.equal(room.withdraw(bia), true)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Caio'])
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.equal(room.state.turn, null)

  assert.equal(room.withdraw(bia), false)
  assert.equal(room.revise(bia, 'alta'), null)

  assert.equal(room.resolveReturn({ relevant: true, turn: active }), 'Lia')
  assert.equal(room.resolveReturn({ relevant: true, turn: active }), null)
  assert.equal(room.state.pendingReturn, null)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Caio'])
  assert.equal(room.state.turn, null)

  const caioTurn = room.start(room.grant())
  assert.equal(caioTurn.participant, 'Caio')
  room.yieldTurn(caioTurn)

  assert.equal(room.state.turn, null)
  assert.equal(room.grant(), null)
  assert.equal(room.events.length, 11)
  assert.equal(room.events[6].type, 'withdrawn')
  assert.equal(room.events[6].seq, 7)
  assert.equal(room.events[6].participant, 'Bia')
  assert.equal(room.events[6].id, 2)
  assert.equal(room.events[7].type, 'returnResolved')
  assert.equal(room.events[7].seq, 8)
  assert.equal(room.events[7].returnTo, 'Lia')
})
