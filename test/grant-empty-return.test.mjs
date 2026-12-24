import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.36: grant() com fila vazia durante pendingReturn devolve null e preserva janela', () => {
  const room = new Room(['Lia', 'Rui'])
  room.request('Rui', 'media')
  const offer = room.grant()
  const active = room.start(offer, { returnTo: 'Lia' })
  assert.equal(room.yieldTurn(active), true)

  assert.equal(room.state.pendingReturn, 'Lia')
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.events.length, 4)

  assert.equal(room.grant(), null)
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.events.length, 4)

  assert.equal(room.resolveReturn({ relevant: true, turn: active }), 'Lia')
  assert.equal(room.resolveReturn({ relevant: true, turn: active }), null)
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.grant(), null)
  assert.equal(room.state.turn, null)
  assert.equal(room.events.length, 5)
  assert.equal(room.events[4].type, 'returnResolved')
  assert.equal(room.events[4].seq, 5)
  assert.equal(room.events[4].participant, 'Rui')
  assert.equal(room.events[4].returnTo, 'Lia')
})
