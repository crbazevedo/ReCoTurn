import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.40: grant() efetivo durante pendingReturn emite returnExpired antes de granted', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.request('Rui', 'media')
  const ruiOffer = room.grant()
  const active = room.start(ruiOffer, { returnTo: 'Lia' })
  assert.equal(room.yieldTurn(active), true)

  // Fila vazia: não expira e não emite returnExpired
  assert.equal(room.grant(), null)
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.equal(room.events.filter((e) => e.type === 'returnExpired').length, 0)

  room.request('Bia', 'media')
  const biaOffer = room.grant()
  assert.equal(biaOffer.participant, 'Bia')
  assert.equal(room.state.pendingReturn, null)

  assert.equal(room.events[5].type, 'returnExpired')
  assert.equal(room.events[5].seq, 6)
  assert.equal(room.events[5].participant, 'Rui')
  assert.equal(room.events[5].id, 1)
  assert.equal(room.events[5].returnTo, 'Lia')
  assert.equal(room.events[6].type, 'granted')
  assert.equal(room.events[6].seq, 7)
  assert.equal(room.events[6].participant, 'Bia')

  // Depois da expiração, resolveReturn continua null sem evento
  assert.equal(room.resolveReturn({ relevant: true, turn: active }), null)
  assert.equal(room.events.length, 7)
})

test('0.1.40: grant() após resolveReturn não emite returnExpired', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.request('Rui', 'media')
  const active = room.start(room.grant(), { returnTo: 'Lia' })
  room.yieldTurn(active)
  assert.equal(room.resolveReturn({ relevant: false, turn: active }), null)
  room.request('Bia', 'media')
  const biaOffer = room.grant()
  assert.equal(biaOffer.participant, 'Bia')
  assert.equal(room.events.filter((e) => e.type === 'returnExpired').length, 0)
})
