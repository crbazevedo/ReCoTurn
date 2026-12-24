import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

function setup() {
  const room = new Room(['Produto', 'Qualidade', 'Engenharia'])
  room.request('Qualidade')
  return { room, offer: room.grant() }
}

test('retirada antes de iniciar e início tardio não reservam retorno', () => {
  const { room, offer } = setup()
  assert.equal(room.yieldTurn(offer), true)
  assert.equal(room.start(offer, { returnTo: 'Produto' }), null)
  assert.equal(room.resolveReturn({ relevant: true }), null)
  assert.deepEqual(room.events.map(e => e.type), ['requested', 'granted', 'yielded'])
})

test('somente após a cessão, uma resolução válida oferece o titular sem conceder', () => {
  const { room, offer } = setup()
  const active = room.start(offer, { returnTo: 'Produto' })
  assert.equal(active.returnTo, 'Produto')
  assert.equal(room.resolveReturn({ relevant: true }), null)
  assert.equal(room.yieldTurn(active), true)
  assert.throws(() => room.resolveReturn({ relevant: 'false' }), TypeError)
  assert.equal(room.resolveReturn({ relevant: true }), 'Produto')
  assert.equal(room.resolveReturn({ relevant: true }), null)
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.deepEqual(room.events.filter(e => e.type === 'returnResolved')
    .map(e => [e.id, e.returnTo, e.relevant]), [[active.id, 'Produto', true]])
})

test('retorno sem relevância é consumido, sem escolher nem remover quem aguarda', () => {
  const { room, offer } = setup()
  const active = room.start(offer, { returnTo: 'Produto' })
  const waiting = room.request('Engenharia')
  room.yieldTurn(active)
  assert.equal(room.resolveReturn({ relevant: false }), null)
  assert.equal(room.resolveReturn({ relevant: true }), null)
  assert.equal(room.events.at(-1).relevant, false)
  assert.deepEqual(room.state.queue, [waiting])
  assert.equal(room.state.turn, null)
})

test('turno antigo não consome retorno novo e concessão explícita encerra a janela', () => {
  const { room, offer } = setup()
  const old = room.start(offer, { returnTo: 'Produto' })
  room.yieldTurn(old)
  room.request('Qualidade')
  const next = room.grant()
  assert.equal(room.resolveReturn({ relevant: true }), null)
  const turn = room.start(next, { returnTo: 'Engenharia' })
  room.yieldTurn(turn)
  assert.equal(room.resolveReturn({ relevant: true, turn: old }), null)
  assert.equal(room.resolveReturn({ relevant: true, turn }), 'Engenharia')
})

test('titular inválido preserva a concessão e o fluxo simples não cria retorno', () => {
  const { room, offer } = setup()
  for (const returnTo of ['Qualidade', 'Ausente']) {
    assert.throws(() => room.start(offer, { returnTo }), RangeError)
    assert.equal(room.state.turn, offer)
  }
  const active = room.start(offer)
  assert.deepEqual(active, { ...offer, phase: 'active' })
  room.yieldTurn(active)
  assert.equal(room.resolveReturn({ relevant: true }), null)
  assert.deepEqual(room.events.map(e => e.type), ['requested', 'granted', 'started', 'yielded'])
})
