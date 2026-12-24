import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.31: revisar de incerta para media durante fala ativa preserva ID, reordena fila e não interrompe turno', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])

  room.request('Lia', 'media')
  const rui = room.request('Rui', 'incerta')
  room.request('Bia', 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia', 'Bia', 'Rui'])
  assert.equal(room.state.turn, null)

  const offer = room.grant()
  const active = room.start(offer)
  assert.equal(active.participant, 'Lia')
  assert.equal(active.phase, 'active')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Bia', 'Rui'])

  const revised = room.revise(rui, 'media')
  assert.equal(revised.id, 2)
  assert.equal(revised.version, 2)
  assert.equal(revised.urgency, 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia'])
  assert.equal(room.state.turn, active)
  assert.equal(room.state.turn.phase, 'active')

  assert.equal(room.grant(), null)
  assert.equal(room.revise(rui, 'baixa'), null)
  assert.equal(room.withdraw(rui), false)

  assert.equal(room.yieldTurn(active), true)

  const ruiTurn = room.start(room.grant())
  assert.equal(ruiTurn.participant, 'Rui')
  assert.equal(ruiTurn.version, 2)
  assert.equal(ruiTurn.urgency, 'media')
  room.yieldTurn(ruiTurn)

  const biaTurn = room.start(room.grant())
  assert.equal(biaTurn.participant, 'Bia')
  room.yieldTurn(biaTurn)

  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.events.length, 16)
  assert.equal(room.events[4].type, 'requested')
  assert.equal(room.events[4].seq, 5)
  assert.equal(room.events[4].urgency, 'incerta')
  assert.equal(room.events[7].type, 'started')
  assert.equal(room.events[7].seq, 8)
  assert.equal(room.events[7].phase, 'active')
  assert.equal(room.events[8].type, 'revised')
  assert.equal(room.events[8].seq, 9)
  assert.equal(room.events[8].id, 2)
  assert.equal(room.events[8].version, 2)
  assert.equal(room.events[8].urgency, 'media')
})
