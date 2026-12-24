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

test('RCT-25: conceder não copia a sala nem ordena a fila, ao vivo ou no replay', (t) => {
  const members = ['Lia', 'Rui', 'Bia']
  const room = new Room(members)
  const copy = new Room(members)
  room.impress('Lia', 'nota')
  room.request('Rui')
  room.request('Bia', 'alta')
  for (const ev of room.events) copy.apply(ev)
  const calls = []
  const restore = [[Array.prototype, 'sort'], [Object, 'fromEntries'], [Set.prototype, Symbol.iterator]]
    .map(([target, name]) => {
      const original = target[name]
      target[name] = function (...args) {
        calls.push(String(name))
        return original.apply(this, args)
      }
      return () => { target[name] = original }
    })
  t.after(() => restore.forEach((undo) => undo()))
  const offer = room.grant()
  copy.apply(room.events.at(-1))
  restore.forEach((undo) => undo())
  assert.equal(offer.participant, 'Bia')
  assert.deepEqual(calls, [])
})

test('RCT-25: a concessão segue a ordem da fila após muitas revisões e retiradas', () => {
  const members = Array.from({ length: 12 }, (_, i) => `p${i}`)
  const urgencies = ['alta', 'media', 'incerta', 'baixa']
  const room = new Room(members)
  let seed = 25
  const pick = (n) => (seed = (seed * 48271) % 2147483647) % n
  for (let i = 0; i < 5000; i++) {
    const action = pick(20)
    const queued = room.state.queue
    const some = queued[pick(queued.length || 1)]
    if (action < 6) room.request(members[pick(12)], urgencies[pick(4)], { topic: `t${pick(3)}` })
    else if (action < 17) room.revise(some, urgencies[pick(4)])
    else if (action < 19) room.withdraw(some)
    else {
      const offer = room.grant()
      assert.equal(offer?.id, queued[0]?.id)
      assert.equal(offer?.version, queued[0]?.version)
      room.yieldTurn(offer)
    }
  }
  const copy = Room.fromEvents(members, room.events)
  assert.deepEqual(copy.events, room.events)
  assert.deepEqual(copy.state, room.state)
})
