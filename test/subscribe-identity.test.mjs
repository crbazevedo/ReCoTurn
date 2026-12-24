import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.46: catch-up reentrante com backlog 1,2,3 e mutação gerando 4 entrega 1,2,3,4 em ordem', () => {
  const room = new Room(['Lia', 'Rui'])
  room.impress('Lia', 'e1')
  room.impress('Rui', 'e2')
  room.impress('Lia', 'e3')

  const seen = []
  room.subscribe((ev) => {
    seen.push(ev.seq)
    if (ev.seq === 1) room.impress('Rui', 'e4')
  }, { fromSeq: 1 })

  assert.deepEqual(seen, [1, 2, 3, 4])
})

test('0.1.46: unsubscribe antigo não derruba reassinatura da mesma função', () => {
  const room = new Room(['Lia'])
  const seen = []
  const fn = (ev) => seen.push(ev.seq)
  const off1 = room.subscribe(fn)
  const off2 = room.subscribe(fn)
  off1()
  room.impress('Lia', 'ativo')
  assert.deepEqual(seen, [1])
  off2()
  room.impress('Lia', 'silenciado')
  assert.deepEqual(seen, [1])
})
