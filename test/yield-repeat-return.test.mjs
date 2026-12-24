import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.37: yieldTurn repetido não consome, duplica nem reabre janela pendingReturn', () => {
  const room = new Room(['Lia', 'Rui'])
  room.request('Rui', 'media')
  const offer = room.grant()
  const active = room.start(offer, { returnTo: 'Lia' })
  assert.equal(room.yieldTurn(active), true)
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.equal(room.state.turn, null)
  assert.equal(room.events.length, 4)

  assert.equal(room.yieldTurn(active), false)
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.equal(room.state.turn, null)
  assert.equal(room.events.length, 4)

  assert.equal(room.resolveReturn({ relevant: true, turn: active }), 'Lia')
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.events.length, 5)

  assert.equal(room.yieldTurn(active), false)
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.events.length, 5)

  assert.equal(room.resolveReturn({ relevant: true, turn: active }), null)
  assert.equal(room.grant(), null)
  assert.equal(room.state.turn, null)
  assert.equal(room.events.length, 5)
  assert.equal(room.events.filter((e) => e.type === 'yielded').length, 1)
  assert.equal(room.events.filter((e) => e.type === 'returnResolved').length, 1)
})
