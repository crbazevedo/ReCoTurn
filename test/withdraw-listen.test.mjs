import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('durante a fala, retirada alheia não interrompe o turno', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])

  room.request('Lia', 'media')
  const rui = room.request('Rui', 'media')
  room.request('Bia', 'media')
  const offer = room.grant()
  const active = room.start(offer)
  assert.equal(active.participant, 'Lia')
  assert.equal(active.phase, 'active')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.state.turn, active)

  room.impress('Rui', 'agora desisto')
  assert.equal(room.state.impressions.Rui, 'agora desisto')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.state.turn, active)

  assert.equal(room.withdraw(rui), true)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia'])
  assert.equal(room.state.queue[0].id, 3)
  assert.equal(room.state.turn, active)
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.withdraw(rui), false)
  assert.equal(room.revise(rui, 'alta'), null)
  assert.equal(room.grant(), null)
  assert.equal(room.state.turn, active)

  assert.equal(room.yieldTurn(active), true)
  assert.equal(room.state.turn, null)
  assert.equal(room.state.pendingReturn, null)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia'])

  const next = room.grant()
  assert.equal(next.participant, 'Bia')
  room.yieldTurn(room.start(next))
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.impressions.Rui, 'agora desisto')
  assert.equal(room.events.some((e) => e.participant === 'Rui' && (e.type === 'granted' || e.type === 'started')), false)
  assert.equal(room.events.length, 14)
})

test('se a retirada esvazia a fila durante a fala, grant depois da cessão devolve null', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  room.request('Lia', 'media')
  const rui = room.request('Rui', 'media')
  const bia = room.request('Bia', 'media')
  const active = room.start(room.grant())

  room.impress('Rui', 'agora desisto')
  assert.equal(room.withdraw(rui), true)
  assert.equal(room.withdraw(bia), true)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.turn, active)
  assert.equal(room.grant(), null)

  assert.equal(room.yieldTurn(active), true)
  assert.equal(room.state.turn, null)
  assert.equal(room.grant(), null)
  assert.equal(room.state.impressions.Rui, 'agora desisto')
  assert.equal(room.events.length, 12)
})
