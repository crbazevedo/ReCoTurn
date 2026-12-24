import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('quem nunca pede pode imprimir várias vezes sem ganhar a vez', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.turn, null)

  room.request('Lia', 'media')
  room.request('Rui', 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia', 'Rui'])
  assert.equal(room.state.turn, null)

  const offerLia = room.grant()
  const activeLia = room.start(offerLia)
  assert.equal(activeLia.participant, 'Lia')
  room.impress('Bia', 'ainda espero')
  assert.equal(room.state.impressions.Bia, 'ainda espero')
  assert.equal(room.state.turn, activeLia)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui'])
  room.yieldTurn(activeLia)

  const offerRui = room.grant()
  const activeRui = room.start(offerRui)
  assert.equal(activeRui.participant, 'Rui')
  room.impress('Bia', 'agora discordo')
  assert.equal(room.state.impressions.Bia, 'agora discordo')
  assert.equal(room.state.turn, activeRui)
  assert.deepEqual(room.state.queue, [])
  room.yieldTurn(activeRui)

  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.state.impressions.Bia, 'agora discordo')
  assert.equal(room.events[0].type, 'impressed')
  assert.equal(room.events[0].participant, 'Bia')
  assert.equal(room.events[0].text, 'posso esperar')
  assert.equal(room.events[5].type, 'impressed')
  assert.equal(room.events[5].participant, 'Bia')
  assert.equal(room.events[5].text, 'ainda espero')
  assert.equal(room.events[9].type, 'impressed')
  assert.equal(room.events[9].participant, 'Bia')
  assert.equal(room.events[9].text, 'agora discordo')
  assert.equal(room.events.some((e) => e.participant === 'Bia' && ['requested', 'granted', 'started'].includes(e.type)), false)
  assert.equal(room.events.length, 11)
})
