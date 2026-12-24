import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('durante a fala, o primeiro pedido de quem só escutava entra no fim da fila sem interromper o turno', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])

  room.request('Lia', 'media')
  room.request('Rui', 'media')
  const offer = room.grant()
  const active = room.start(offer)
  assert.equal(active.participant, 'Lia')
  assert.equal(active.phase, 'active')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui'])
  assert.equal(room.state.turn, active)

  room.impress('Bia', 'agora quero falar')
  assert.equal(room.state.impressions.Bia, 'agora quero falar')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui'])
  assert.equal(room.state.turn, active)
  assert.equal(room.state.pendingReturn, null)

  const bia = room.request('Bia', 'media')
  assert.equal(bia.id, 3)
  assert.equal(bia.version, 1)
  assert.deepEqual(room.state.queue.map((r) => [r.participant, r.id]), [['Rui', 2], ['Bia', 3]])
  assert.equal(room.state.turn, active)
  assert.equal(room.request('Bia', 'media'), null)
  assert.equal(room.state.turn, active)
  assert.equal(room.grant(), null)
  assert.equal(room.state.turn, active)

  assert.equal(room.yieldTurn(active), true)
  assert.equal(room.state.turn, null)
  assert.equal(room.state.pendingReturn, null)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])

  for (const name of ['Rui', 'Bia']) {
    const next = room.grant()
    assert.equal(next.participant, name)
    room.yieldTurn(room.start(next))
  }
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.impressions.Bia, 'agora quero falar')
  const biaRequests = room.events.filter((e) => e.type === 'requested' && e.participant === 'Bia')
  assert.equal(biaRequests.length, 1)
  assert.equal(biaRequests[0].seq, 9)
  assert.equal(biaRequests[0].id, 3)
  assert.equal(room.events.length, 16)
})
