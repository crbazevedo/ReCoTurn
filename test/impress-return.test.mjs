import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.34: impressão durante janela pendingReturn é registrada sem consumir retorno nem alterar fila', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.request('Rui', 'media')
  room.request('Bia', 'media')

  const offer = room.grant()
  const active = room.start(offer, { returnTo: 'Lia' })
  assert.equal(room.yieldTurn(active), true)
  assert.equal(room.state.turn, null)
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia'])

  room.impress('Lia', 'ainda quero concluir')
  assert.equal(room.state.impressions.Lia, 'ainda quero concluir')
  assert.equal(room.state.turn, null)
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia'])

  assert.equal(room.resolveReturn({ relevant: true, turn: active }), 'Lia')
  assert.equal(room.resolveReturn({ relevant: true, turn: active }), null)
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia'])
  assert.equal(room.state.impressions.Lia, 'ainda quero concluir')

  const biaTurn = room.start(room.grant())
  assert.equal(biaTurn.participant, 'Bia')
  room.yieldTurn(biaTurn)

  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.grant(), null)
  assert.equal(room.events.length, 10)
  assert.deepEqual(room.events[5], {
    seq: 6,
    type: 'impressed',
    participant: 'Lia',
    text: 'ainda quero concluir'
  })
  assert.equal(room.events[6].type, 'returnResolved')
  assert.equal(room.events[6].seq, 7)
  assert.equal(room.events[6].participant, 'Rui')
  assert.equal(room.events[6].returnTo, 'Lia')
  assert.equal(room.events[6].relevant, true)
})
