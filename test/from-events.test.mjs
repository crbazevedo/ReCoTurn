import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('0.1.41: Room.fromEvents reconstrói estado exato em qualquer ponto inclusive com pendingReturn', () => {
  const original = new Room(['Lia', 'Rui', 'Bia'])
  original.impress('Lia', 'faltam dados')
  const rui = original.request('Rui', 'media')
  original.revise(rui, 'alta')
  const active = original.start(original.grant(), { returnTo: 'Lia' })
  original.yieldTurn(active)
  original.request('Bia', 'incerta')

  for (let n = 0; n <= original.events.length; n += 1) {
    const partial = original.events.slice(0, n)
    const rebuilt = Room.fromEvents(['Lia', 'Rui', 'Bia'], partial)
    assert.deepEqual(rebuilt.events, partial)
  }

  const restored = Room.fromEvents(['Lia', 'Rui', 'Bia'], original.events)
  assert.deepEqual(restored.state, original.state)
  assert.equal(restored.state.pendingReturn, 'Lia')

  // Continuidade sem colisão de ID nem seq
  const lia = restored.request('Lia', 'baixa')
  assert.equal(lia.id, 3)
  assert.equal(restored.events[restored.events.length - 1].seq, original.events.length + 1)

  // Expiração explícita preservada após reconstrução
  const biaOffer = restored.grant()
  assert.equal(biaOffer.participant, 'Bia')
  assert.equal(restored.events.some((e) => e.type === 'returnExpired' && e.returnTo === 'Lia'), true)
})

test('0.1.41: Room.fromEvents recusa logs inválidos sem criar sala parcial', () => {
  assert.throws(() => Room.fromEvents(['Lia'], 'nao-array'), TypeError)
  assert.throws(() => Room.fromEvents(['Lia'], [{ seq: 2, type: 'impressed', participant: 'Lia', text: 'oi' }]), RangeError)
  assert.throws(() => Room.fromEvents(['Lia'], [{ seq: 1, type: 'impressed', participant: 'Desconhecido', text: 'oi' }]), RangeError)
  assert.throws(() => Room.fromEvents(['Lia'], [{ seq: 1, type: 'inexistente', participant: 'Lia' }]), RangeError)
  assert.throws(() => Room.fromEvents(['Lia'], [{ seq: 1, type: 'granted', participant: 'Lia', id: 1 }]), RangeError)
})
