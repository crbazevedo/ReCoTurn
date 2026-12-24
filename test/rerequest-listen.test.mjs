import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('durante a fala, pedido novo depois da retirada volta ao fim da fila sem interromper o turno', () => {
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

  assert.equal(room.withdraw(rui), true)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia'])
  assert.equal(room.state.turn, active)

  room.impress('Rui', 'agora tenho dados')
  assert.equal(room.state.impressions.Rui, 'agora tenho dados')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia'])
  assert.equal(room.state.turn, active)
  assert.equal(room.state.pendingReturn, null)

  const again = room.request('Rui', 'media')
  assert.equal(again.id, 4)
  assert.equal(again.version, 1)
  assert.deepEqual(room.state.queue.map((r) => [r.participant, r.id]), [['Bia', 3], ['Rui', 4]])
  assert.equal(room.state.turn, active)
  assert.equal(room.withdraw(rui), false)
  assert.equal(room.revise(rui, 'alta'), null)
  assert.equal(room.request('Rui', 'media'), null)
  assert.equal(room.grant(), null)
  assert.equal(room.state.turn, active)

  assert.equal(room.yieldTurn(active), true)
  assert.equal(room.state.turn, null)
  assert.equal(room.state.pendingReturn, null)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia', 'Rui'])

  for (const name of ['Bia', 'Rui']) {
    const next = room.grant()
    assert.equal(next.participant, name)
    room.yieldTurn(room.start(next))
  }
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.impressions.Rui, 'agora tenho dados')
  assert.equal(room.events.filter((e) => e.type === 'requested' && e.participant === 'Rui').at(-1).id, 4)
  assert.equal(room.events.length, 18)
})
