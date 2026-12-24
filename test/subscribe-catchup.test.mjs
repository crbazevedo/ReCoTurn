import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.44: #flush FIFO não-reentrante mantém seq em ordem e réplica idêntica', () => {
  const members = ['Lia', 'Rui']
  const src = new Room(members)
  const replica = new Room(members)
  const seqs = []

  // Listener A reativo: ao ver requested, concede e inicia imediatamente
  src.subscribe((ev) => {
    if (ev.type === 'requested') {
      const offer = src.grant()
      src.start(offer)
    }
  })
  // Listener B replicador: precisa receber seq 1, 2, 3 exatamente em ordem!
  src.subscribe((ev) => {
    seqs.push(ev.seq)
    replica.apply(ev)
  })

  src.request('Lia', 'media')
  assert.deepEqual(seqs, [1, 2, 3])
  assert.deepEqual(replica.state, src.state)
  assert.deepEqual(replica.events, src.events)
})

test('0.1.44: retorno de grant() e start() não é contaminado por listener reativo', () => {
  const room = new Room(['Lia', 'Rui'])
  room.subscribe((ev) => {
    if (ev.type === 'granted') {
      const active = room.start(room.state.turn)
      room.yieldTurn(active)
    }
  })
  room.request('Lia', 'media')
  const offer = room.grant()
  assert.equal(offer.participant, 'Lia')
  assert.equal(offer.phase, 'granted')
  assert.equal(room.state.turn, null)
})

test('0.1.44: listener async rejeitado é isolado sem quebrar a sala', async () => {
  const room = new Room(['Lia'])
  const failed = []
  room.subscribe(async () => { throw new Error('async boom') }, { onError: (err) => failed.push(err.message) })
  const seen = []
  room.subscribe((ev) => seen.push(ev.seq))
  room.request('Lia', 'media')
  await new Promise(setImmediate)
  assert.deepEqual(seen, [1])
  assert.deepEqual(failed, ['async boom'])
})

test('0.1.44: subscribe com { fromSeq } faz catch-up sem lacuna nem duplicata', () => {
  const members = ['Lia', 'Rui', 'Bia']
  const src = new Room(members)
  const replica = new Room(members)
  const off1 = src.subscribe((ev) => replica.apply(ev))

  src.impress('Lia', 'antes')
  src.request('Rui', 'media')
  // Réplica desconecta no meio
  off1()
  src.grant()
  src.request('Bia', 'media')

  // Reconecta exatamente a partir do próximo seq
  src.subscribe((ev) => replica.apply(ev), { fromSeq: replica.events.length + 1 })
  src.impress('Bia', 'ao vivo de novo')

  assert.deepEqual(replica.state, src.state)
  assert.deepEqual(replica.events, src.events)
  assert.throws(() => src.subscribe(() => {}, { fromSeq: 0 }), RangeError)
})
