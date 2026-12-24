import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.42: réplica via room.apply(ev) espelha estado e eventos a cada passo', () => {
  const members = ['Lia', 'Rui', 'Bia']
  const src = new Room(members)
  const replica = new Room(members)

  const sync = () => {
    while (replica.events.length < src.events.length) {
      replica.apply(src.events[replica.events.length])
    }
    assert.deepEqual(replica.state, src.state)
    assert.deepEqual(replica.events, src.events)
  }

  src.impress('Lia', 'discordo'); sync()
  const rui = src.request('Rui', 'media'); sync()
  src.revise(rui, 'alta'); sync()
  const o = src.grant(); sync()
  const active = src.start(o, { returnTo: 'Lia' }); sync()
  src.yieldTurn(active); sync()
  src.request('Bia', 'media'); sync()
  src.grant(); sync()
})

test('0.1.42: room.apply recusa todos os 5 casos de log adulterado sem mutar estado', () => {
  // 1) granted fora de ordem
  const r1 = new Room(['Lia', 'Rui'])
  r1.apply({ seq: 1, type: 'requested', participant: 'Lia', urgency: 'baixa', id: 1, version: 1 })
  r1.apply({ seq: 2, type: 'requested', participant: 'Rui', urgency: 'alta', id: 2, version: 1 })
  const before1 = r1.state
  assert.throws(() => r1.apply({ seq: 3, type: 'granted', participant: 'Lia', id: 1, version: 1 }), RangeError)
  assert.deepEqual(r1.state, before1)

  // 2) granted sem returnExpired anterior
  const r2 = new Room(['Lia', 'Rui', 'Bia'])
  r2.request('Rui', 'media')
  const a2 = r2.start(r2.grant(), { returnTo: 'Lia' })
  r2.yieldTurn(a2)
  r2.request('Bia', 'media')
  const before2 = r2.state
  assert.throws(() => r2.apply({ seq: 6, type: 'granted', participant: 'Bia', id: 2, version: 1 }), RangeError)
  assert.deepEqual(r2.state, before2)

  // 3) relevant string "false" deve falhar TypeError
  assert.throws(() => r2.apply({ seq: 6, type: 'returnResolved', participant: 'Rui', id: 1, returnTo: 'Lia', relevant: 'false' }), TypeError)

  // 4) ID fraco (NaN / float) deve falhar RangeError
  const r4 = new Room(['Lia'])
  assert.throws(() => r4.apply({ seq: 1, type: 'requested', participant: 'Lia', urgency: 'media', id: NaN, version: 1 }), RangeError)
  assert.throws(() => r4.apply({ seq: 1, type: 'requested', participant: 'Lia', urgency: 'media', id: 1.5, version: 1 }), RangeError)

  // 5) version / participant divergente
  const r5 = new Room(['Lia', 'Rui'])
  r5.request('Lia', 'media')
  assert.throws(() => r5.apply({ seq: 2, type: 'revised', participant: 'Lia', urgency: 'alta', id: 1, version: 99 }), RangeError)
  r5.grant()
  assert.throws(() => r5.apply({ seq: 3, type: 'started', participant: 'Rui', id: 1 }), RangeError)
})
