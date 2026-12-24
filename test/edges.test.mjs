import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('incerta fica abaixo de media e acima de baixa', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.request('Lia', 'baixa')
  room.request('Rui', 'incerta')
  room.request('Bia', 'media')
  assert.deepEqual(room.state.queue.map(r => r.participant), ['Bia', 'Rui', 'Lia'])
  assert.equal(room.grant().participant, 'Bia')
})

test('construtor rejeita lista vazia, nome com espaço e nome repetido', () => {
  assert.throws(() => new Room([]), TypeError)
  assert.throws(() => new Room([' Lia']), TypeError)
  assert.throws(() => new Room(['Lia ']), TypeError)
  assert.throws(() => new Room(['Lia', 'Lia']), TypeError)
  assert.throws(() => new Room('Lia'), TypeError)
})

test('urgência inválida falha mesmo quando o pedido seria duplicata', () => {
  const room = new Room(['Lia', 'Rui'])
  room.request('Lia')
  assert.throws(() => room.request('Lia', 'urgente'), RangeError)
  assert.throws(() => room.request('Rui', 'urgente'), RangeError)
  const lia = room.state.queue[0]
  assert.throws(() => room.revise(lia, 'urgente'), RangeError)
  assert.equal(room.state.queue[0], lia)
})

test('token de outra sala não altera esta sala', () => {
  const a = new Room(['Lia', 'Rui'])
  const b = new Room(['Lia', 'Rui'])
  const request = a.request('Lia')
  const offer = a.grant()
  assert.equal(b.revise(request, 'alta'), null)
  assert.equal(b.withdraw(request), false)
  assert.equal(b.start(offer), null)
  assert.equal(b.yieldTurn(offer), false)
  assert.equal(a.state.turn, offer)
})

test('null nas opções equivale a omitir o objeto', () => {
  const room = new Room(['Produto', 'Qualidade'])
  room.request('Qualidade')
  const offer = room.grant()
  const active = room.start(offer, null)
  assert.equal(active.phase, 'active')
  assert.equal(active.returnTo, undefined)
  room.yieldTurn(active)
  assert.equal(room.resolveReturn(null), null)
  assert.equal(room.state.pendingReturn, null)
})

test('resolveReturn sem relevant booleano falha e revise pode manter a urgência', () => {
  const room = new Room(['Produto', 'Qualidade'])
  const first = room.request('Qualidade', 'media')
  const same = room.revise(first, 'media')
  assert.equal(same.urgency, 'media')
  assert.equal(same.version, 2)
  const offer = room.grant()
  const active = room.start(offer, { returnTo: 'Produto' })
  room.yieldTurn(active)
  assert.equal(room.state.pendingReturn, 'Produto')
  assert.throws(() => room.resolveReturn({}), TypeError)
  assert.equal(room.state.pendingReturn, 'Produto')
  assert.equal(room.resolveReturn({ relevant: true }), 'Produto')
  assert.equal(room.state.pendingReturn, null)
})

test('concessão explícita limpa pendingReturn sem resolver', () => {
  const room = new Room(['Produto', 'Qualidade', 'Engenharia'])
  room.request('Qualidade')
  const active = room.start(room.grant(), { returnTo: 'Produto' })
  room.yieldTurn(active)
  room.request('Engenharia')
  assert.equal(room.state.pendingReturn, 'Produto')
  assert.equal(room.grant().participant, 'Engenharia')
  assert.equal(room.state.pendingReturn, null)
  assert.equal(room.resolveReturn({ relevant: true }), null)
})
