import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.39: oferta cedida sem início não reabre janela pendingReturn', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.request('Rui', 'media')
  const ruiOffer = room.grant()
  const active = room.start(ruiOffer, { returnTo: 'Lia' })
  assert.equal(room.yieldTurn(active), true)
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.equal(room.events.length, 4)

  room.request('Bia', 'media')
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia'])
  assert.equal(room.events.length, 5)

  const biaOffer = room.grant()
  assert.equal(biaOffer.participant, 'Bia')
  assert.equal(biaOffer.phase, 'granted')
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.events.length, 7)
  assert.equal(room.events[5].type, 'returnExpired')
  assert.equal(room.events[5].returnTo, 'Lia')
  assert.equal(room.events[6].type, 'granted')
  assert.equal(room.events.filter((e) => e.type === 'returnResolved').length, 0)

  assert.equal(room.yieldTurn(biaOffer), true)
  assert.equal(room.state.turn, null)
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.events.length, 8)

  assert.equal(room.resolveReturn({ relevant: true, turn: active }), null)
  assert.equal(room.resolveReturn({ relevant: true }), null)
  assert.equal(room.grant(), null)
  assert.equal(room.events.length, 8)
  assert.equal(room.events[7].type, 'yielded')
  assert.equal(room.events[7].participant, 'Bia')
  assert.equal(room.events[7].phase, 'granted')
  assert.equal(room.events[7].returnTo, undefined)
})
