import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('três impressões não entram na fila nem concedem a vez', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', '  discordo  ')
  room.impress('Rui', 'quero dados')
  room.impress('Bia', 'cedo a vez')
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.impressions, {
    Lia: 'discordo',
    Rui: 'quero dados',
    Bia: 'cedo a vez'
  })
  assert.deepEqual(room.events.map((e) => e.type), ['impressed', 'impressed', 'impressed'])
})

test('impressão inválida não grava evento nem muda estado', () => {
  const room = new Room(['Lia', 'Rui'])
  assert.throws(() => room.impress('Lia', '   '), RangeError)
  assert.throws(() => room.impress('Lia', 1), TypeError)
  assert.throws(() => room.impress('Nemo', 'oi'), RangeError)
  assert.throws(() => room.impress('Lia', 'x'.repeat(281)), RangeError)
  assert.equal(room.events.length, 0)
  assert.deepEqual(room.state.impressions, {})
})

test('impressão não altera pedido, vez nem desempate', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  const lia = room.request('Lia', 'baixa')
  room.request('Rui', 'baixa')
  room.impress('Lia', 'ainda baixa')
  room.impress('Bia', 'observo')
  assert.equal(room.state.queue[0], lia)
  const offer = room.grant()
  assert.equal(offer.participant, 'Lia')
  room.impress('Lia', 'com a vez')
  assert.equal(room.state.turn, offer)
  assert.equal(room.state.impressions.Lia, 'com a vez')
})

test('três pedidos, revisão, retirada e duas concessões seguem prioridade', () => {
  const room = new Room(['Lia', 'Rui', 'Bia'])
  room.impress('Lia', 'a')
  room.impress('Rui', 'b')
  room.impress('Bia', 'c')
  const lia = room.request('Lia', 'baixa')
  room.request('Rui', 'media')
  const bia = room.request('Bia', 'alta')
  room.revise(lia, 'alta')
  room.withdraw(bia)
  const first = room.grant()
  assert.equal(first.participant, 'Lia')
  room.yieldTurn(room.start(first))
  const second = room.grant()
  assert.equal(second.participant, 'Rui')
  room.yieldTurn(room.start(second))
  assert.equal(room.state.turn, null)
  assert.deepEqual(room.state.queue, [])
  assert.equal(room.state.impressions.Bia, 'c')
})

test('mutar o retorno ou o estado não altera a sala', () => {
  const room = new Room(['Lia'])
  const record = room.impress('Lia', ' original ')
  assert.throws(() => { record.text = 'x' }, TypeError)
  const snap = room.state.impressions
  assert.throws(() => { snap.Lia = 'x' }, TypeError)
  assert.equal(room.state.impressions.Lia, 'original')
})
