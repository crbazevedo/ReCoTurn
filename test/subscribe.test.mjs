import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.43: subscribe replica em tempo real inclusive returnExpired + granted', () => {
  const members = ['Lia', 'Rui', 'Bia']
  const src = new Room(members)
  const replica = new Room(members)
  const received = []
  const off = src.subscribe((ev) => {
    received.push(ev)
    replica.apply(ev)
  })

  src.impress('Lia', 'faltam dados')
  const rui = src.request('Rui', 'media')
  src.revise(rui, 'alta')
  const active = src.start(src.grant(), { returnTo: 'Lia' })
  src.yieldTurn(active)
  src.request('Bia', 'media')
  src.grant() // emits returnExpired + granted

  assert.deepEqual(replica.state, src.state)
  assert.deepEqual(replica.events, src.events)
  assert.equal(received.length, src.events.length)

  off()
  src.impress('Bia', 'depois do off')
  assert.equal(received.length, src.events.length - 1)
})

test('0.1.43: erro de listener não quebra a sala nem impede outros listeners', () => {
  const room = new Room(['Lia'])
  const seen = []
  room.subscribe(() => { throw new Error('boom') })
  room.subscribe((ev) => seen.push(ev.seq))
  room.request('Lia', 'media')
  assert.deepEqual(seen, [1])
  assert.equal(room.state.queue.length, 1)
})

test('0.1.43: apply recusa salto de ID, version adulterada e returnExpired com fila vazia', () => {
  const r = new Room(['Lia', 'Rui'])
  assert.throws(() => r.apply({ seq: 1, type: 'requested', participant: 'Lia', urgency: 'media', id: 50, version: 1 }), RangeError)
  r.request('Rui', 'media')
  const active = r.start(r.grant(), { returnTo: 'Lia' })
  r.yieldTurn(active)
  assert.throws(() => r.apply({ seq: 5, type: 'returnExpired', participant: 'Rui', id: 1, version: 1, returnTo: 'Lia' }), RangeError)
  assert.throws(() => r.apply({ seq: 5, type: 'returnResolved', participant: 'Rui', id: 1, version: 99, returnTo: 'Lia', relevant: true }), RangeError)
})
