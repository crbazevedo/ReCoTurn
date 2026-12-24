import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.45: mutação durante catch-up de subscribe({fromSeq}) não cria lacuna nem duplicata', () => {
  const members = ['Lia', 'Rui']
  const src = new Room(members)
  const replica = new Room(members)
  src.request('Lia', 'media')

  const seqs = []
  src.subscribe((ev) => {
    seqs.push(ev.seq)
    replica.apply(ev)
    if (ev.type === 'requested') {
      const offer = src.grant()
      src.start(offer)
    }
  }, { fromSeq: 1 })

  assert.deepEqual(seqs, [1, 2, 3])
  assert.deepEqual(replica.state, src.state)
  assert.deepEqual(replica.events, src.events)
})

test('0.1.45: subscribe({fromSeq}) dentro de listener com outbox pendente não duplica eventos', () => {
  const members = ['Lia', 'Rui', 'Bia']
  const src = new Room(members)
  const replica = new Room(members)
  const seqs = []

  src.subscribe((ev) => {
    if (ev.type === 'returnExpired') {
      // Assina no meio do flush quando `granted` ainda está na outbox!
      src.subscribe((e2) => {
        seqs.push(e2.seq)
        replica.apply(e2)
      }, { fromSeq: 1 })
    }
  })

  src.request('Rui', 'media')
  const active = src.start(src.grant(), { returnTo: 'Lia' })
  src.yieldTurn(active)
  src.request('Bia', 'media')
  src.grant() // returnExpired + granted

  assert.deepEqual(seqs, [1, 2, 3, 4, 5, 6, 7])
  assert.deepEqual(replica.state, src.state)
  assert.deepEqual(replica.events, src.events)
})

test('0.1.45: apply() retorna o próprio evento aplicado mesmo com listener reativo', () => {
  const room = new Room(['Lia', 'Rui'])
  room.subscribe((ev) => {
    if (ev.type === 'requested') room.grant()
  })
  const applied = room.apply({ seq: 1, type: 'requested', participant: 'Lia', urgency: 'media', id: 1, version: 1 })
  assert.equal(applied.seq, 1)
  assert.equal(applied.type, 'requested')
})
