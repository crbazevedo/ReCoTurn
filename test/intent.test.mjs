import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('revisar a impressão e retirar preserva o texto novo e não concede a vez', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  const lia = room.request('Lia', 'alta')
  room.request('Rui', 'media')
  room.request('Bia', 'baixa')
  room.impress('Lia', 'agora concordo')
  assert.equal(room.state.impressions.Lia, 'agora concordo')
  assert.equal(room.state.queue[0], lia)
  assert.equal(room.state.turn, null)
  room.withdraw(lia)
  assert.equal(room.state.impressions.Lia, 'agora concordo')
  assert.equal(room.state.queue[0].participant, 'Rui')
  const offer = room.grant()
  assert.equal(offer.participant, 'Rui')
})
