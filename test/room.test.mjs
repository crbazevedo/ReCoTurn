import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('duas concessões no mesmo ciclo reservam uma única vez até a cessão', async () => {
  const room = new Room(['Lia', 'Rui'])
  room.request('Rui')
  const lia = room.request('Lia', 'baixa')
  room.revise(lia, 'alta')
  const [offer, duplicate] = await Promise.all([1, 2].map(() =>
    Promise.resolve().then(() => room.grant())))
  assert.equal(offer.participant, 'Lia')
  assert.equal(duplicate, null)
  assert.equal(room.yieldTurn(offer), true)
  const next = room.grant()
  assert.equal(next.participant, 'Rui')
  assert.equal(room.start(offer), null)
  const active = room.start(next)
  assert.equal(room.yieldTurn(next), false)
  assert.equal(room.grant(), null)
  assert.equal(room.state.turn, active)
  assert.equal(room.yieldTurn(active), true)
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.events.map(e => [e.seq, e.type, e.participant]), [
    [1, 'requested', 'Rui'], [2, 'requested', 'Lia'], [3, 'revised', 'Lia'],
    [4, 'granted', 'Lia'], [5, 'yielded', 'Lia'], [6, 'granted', 'Rui'],
    [7, 'started', 'Rui'], [8, 'yielded', 'Rui']
  ])
})

test('revisão preserva desempate e retirada invalida respostas antigas', () => {
  const room = new Room(['Lia', 'Rui'])
  const old = room.request('Lia', 'baixa')
  room.request('Rui')
  assert.equal(room.request('Lia'), null)
  const revised = room.revise(old, 'media')
  assert.equal(revised.version, 2)
  assert.equal(room.state.queue[0], revised)
  assert.equal(room.withdraw(old), false)
  assert.equal(room.withdraw(revised), true)
  assert.equal(room.events.at(-1).type, 'withdrawn')
  const fresh = room.request('Lia')
  assert.equal(room.revise(revised, 'alta'), null)
  assert.equal(room.withdraw(revised), false)
  assert.equal(room.grant().participant, 'Rui')
  assert.deepEqual(room.state.queue, [fresh])
})

test('cessão antiga não encerra a nova vez do mesmo titular', () => {
  const room = new Room(['Lia', 'Rui'])
  room.request('Lia')
  const first = room.start(room.grant())
  room.request('Rui', 'alta')
  assert.equal(room.grant(), null)
  assert.equal(room.yieldTurn(first), true)
  room.request('Lia', 'alta')
  const rui = room.grant()
  assert.equal(rui.participant, 'Rui')
  room.yieldTurn(rui)
  const current = room.start(room.grant())
  assert.equal(room.yieldTurn(first), false)
  assert.equal(room.state.turn, current)
})
