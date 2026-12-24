import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('revisar a impressão e o pedido muda a urgência sem conceder a vez', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  const lia = room.request('Lia', 'baixa')
  room.request('Rui', 'media')
  room.request('Bia', 'baixa')
  room.impress('Lia', 'agora concordo')
  assert.equal(room.state.impressions.Lia, 'agora concordo')
  assert.equal(room.state.queue[0].participant, 'Rui')
  assert.equal(room.state.turn, null)
  const revised = room.revise(lia, 'alta')
  assert.equal(revised.id, lia.id)
  assert.equal(revised.urgency, 'alta')
  assert.equal(room.state.queue[0].participant, 'Lia')
  assert.equal(room.state.turn, null)
  const offer = room.grant()
  assert.equal(offer.participant, 'Lia')
  assert.equal(room.state.impressions.Lia, 'agora concordo')
})
