import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.35: candidato ao retorno faz pedido próprio durante janela pendingReturn', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.request('Rui', 'media')
  room.request('Bia', 'media')

  const offer = room.grant()
  const active = room.start(offer, { returnTo: 'Lia' })
  assert.equal(room.yieldTurn(active), true)
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia'])

  const lia = room.request('Lia', 'media')
  assert.equal(lia.id, 3)
  assert.equal(lia.version, 1)
  assert.equal(room.request('Lia', 'media'), null)
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia', 'Lia'])

  assert.equal(room.resolveReturn({ relevant: true, turn: active }), 'Lia')
  assert.equal(room.resolveReturn({ relevant: true, turn: active }), null)
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia', 'Lia'])

  const biaTurn = room.start(room.grant())
  assert.equal(biaTurn.participant, 'Bia')
  room.yieldTurn(biaTurn)

  const liaTurn = room.start(room.grant())
  assert.equal(liaTurn.participant, 'Lia')
  assert.equal(liaTurn.id, 3)
  room.yieldTurn(liaTurn)

  assert.equal(room.state.turn, null)
  assert.equal(room.grant(), null)
  assert.equal(room.events.length, 13)
  assert.equal(room.events[5].type, 'requested')
  assert.equal(room.events[5].seq, 6)
  assert.equal(room.events[5].participant, 'Lia')
  assert.equal(room.events[5].id, 3)
  assert.equal(room.events[6].type, 'returnResolved')
  assert.equal(room.events[6].seq, 7)
  assert.equal(room.events[6].participant, 'Rui')
  assert.equal(room.events[6].returnTo, 'Lia')
})
