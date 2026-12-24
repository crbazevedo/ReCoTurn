import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('com a sala livre, baixar a urgência preserva o ID e cede posição', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  assert.deepEqual(room.state.queue, [])

  const lia = room.request('Lia', 'alta')
  room.request('Rui', 'media')
  room.request('Bia', 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia', 'Rui', 'Bia'])
  assert.equal(room.state.turn, null)

  room.impress('Lia', 'agora posso esperar')
  assert.equal(room.state.impressions.Lia, 'agora posso esperar')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia', 'Rui', 'Bia'])
  assert.equal(room.state.turn, null)

  const revised = room.revise(lia, 'baixa')
  assert.equal(revised.id, 1)
  assert.equal(revised.version, 2)
  assert.equal(revised.urgency, 'baixa')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Rui', 'Bia', 'Lia'])
  assert.equal(room.state.turn, null)
  assert.equal(room.revise(lia, 'alta'), null)
  assert.equal(room.withdraw(lia), false)
  assert.equal(room.request('Lia', 'alta'), null)

  for (const name of ['Rui', 'Bia', 'Lia']) {
    const next = room.grant()
    assert.equal(next.participant, name)
    room.yieldTurn(room.start(next))
  }
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.state.impressions.Lia, 'agora posso esperar')
  assert.equal(room.events[6].type, 'impressed')
  assert.equal(room.events[6].participant, 'Lia')
  assert.equal(room.events[6].text, 'agora posso esperar')
  assert.equal(room.events[7].type, 'revised')
  assert.equal(room.events[7].participant, 'Lia')
  assert.equal(room.events[7].id, 1)
  assert.equal(room.events[7].version, 2)
  assert.equal(room.events[7].urgency, 'baixa')
  assert.equal(room.events.length, 17)
})

test('no empate de urgência, baixar para media preserva o ID e o lugar', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'discordo')
  room.impress('Rui', 'faltam dados')
  room.impress('Bia', 'posso esperar')
  const lia = room.request('Lia', 'alta')
  room.request('Rui', 'media')
  room.request('Bia', 'media')
  const revised = room.revise(lia, 'media')
  assert.equal(revised.id, 1)
  assert.equal(revised.version, 2)
  assert.equal(revised.urgency, 'media')
  assert.deepEqual(room.state.queue.map((r) => r.participant), ['Lia', 'Rui', 'Bia'])
  assert.equal(room.state.turn, null)
  assert.equal(room.revise(lia, 'baixa'), null)
  assert.equal(room.withdraw(lia), false)

  for (const name of ['Lia', 'Rui', 'Bia']) {
    const next = room.grant()
    assert.equal(next.participant, name)
    room.yieldTurn(room.start(next))
  }
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.events.length, 16)
})
