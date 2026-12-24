import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('durante a fala, impressão e revisão alheias não interrompem o turno', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])

  room.request('Lia', 'media')
  room.request('Rui', 'media')
  const bia = room.request('Bia', 'media')
  const offer = room.grant()
  const active = room.start(offer)
  assert.equal(active.participant, 'Lia')
  assert.equal(active.phase, 'active')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.state.turn, active)

  room.impress('Bia', 'agora discordo')
  assert.equal(room.state.impressions.Bia, 'agora discordo')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.state.turn, active)

  const revised = room.revise(bia, 'alta')
  assert.equal(revised.id, 3)
  assert.equal(revised.version, 2)
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia', 'Rui'])
  assert.equal(room.state.turn, active)
  assert.equal(room.state.pendingReturn, null)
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
  assert.equal(room.state.impressions.Bia, 'agora discordo')
  assert.equal(room.events.length, 17)
})
