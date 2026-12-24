import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('revisar a impressão depois da concessão e ceder antes de começar não concede a ninguém', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])

  room.request('Lia', 'alta')
  room.request('Rui', 'media')
  room.request('Bia', 'baixa')
  const offer = room.grant()
  assert.equal(offer.participant, 'Lia')
  assert.equal(offer.phase, 'granted')

  room.impress('Lia', 'agora concordo')
  assert.equal(room.state.impressions.Lia, 'agora concordo')
  assert.equal(room.state.turn.participant, 'Lia')
  assert.equal(room.state.turn.phase, 'granted')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.state.pendingReturn, null)

  assert.equal(room.yieldTurn(offer), true)
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.start(offer), null)
  assert.equal(room.events.some((e) => e.type === 'started' && e.participant === 'Lia'), false)
  const yielded = room.events.find((e) => e.type === 'yielded' && e.participant === 'Lia')
  assert.equal(yielded.phase, 'granted')
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.state.impressions.Lia, 'agora concordo')

  const next = room.grant()
  assert.equal(next.participant, 'Rui')
})
