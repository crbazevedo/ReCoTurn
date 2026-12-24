import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.32: revisão alheia durante janela pendingReturn reordena fila sem consumir retorno', () => {
  const room = new Room(['Lia', 'Rui', 'Bia', 'Caio'])
  room.request('Rui', 'media')
  room.request('Bia', 'media')
  const caio = room.request('Caio', 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia', 'Caio'])

  const offer = room.grant()
  const active = room.start(offer, { returnTo: 'Lia' })
  assert.equal(room.yieldTurn(active), true)
  assert.equal(room.state.turn, null)
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia', 'Caio'])

  const revised = room.revise(caio, 'alta')
  assert.equal(revised.id, 3)
  assert.equal(revised.version, 2)
  assert.equal(revised.urgency, 'alta')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Caio', 'Bia'])
  assert.equal(room.state.turn, null)
  assert.equal(room.state.pendingReturn, 'Lia')

  assert.equal(room.revise(caio, 'baixa'), null)
  assert.equal(room.withdraw(caio), false)

  assert.equal(room.resolveReturn({ relevant: true, turn: active }), 'Lia')
  assert.equal(room.resolveReturn({ relevant: true, turn: active }), null)
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Caio', 'Bia'])

  const caioTurn = room.start(room.grant())
  assert.equal(caioTurn.participant, 'Caio')
  assert.equal(caioTurn.version, 2)
  room.yieldTurn(caioTurn)

  const biaTurn = room.start(room.grant())
  assert.equal(biaTurn.participant, 'Bia')
  room.yieldTurn(biaTurn)

  assert.equal(room.state.turn, null)
  assert.equal(room.state.pendingReturn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.events.length, 14)
  assert.equal(room.events[6].type, 'revised')
  assert.equal(room.events[6].seq, 7)
  assert.equal(room.events[6].id, 3)
  assert.equal(room.events[6].version, 2)
  assert.equal(room.events[6].urgency, 'alta')
  assert.equal(room.events[7].type, 'returnResolved')
  assert.equal(room.events[7].seq, 8)
  assert.equal(room.events[7].returnTo, 'Lia')
  assert.equal(room.events[7].relevant, true)
})
