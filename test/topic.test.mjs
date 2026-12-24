import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('same participant can hold multiple pending requests with distinct topics', () => {
  const room = new Room(['product', 'quality', 'engineering'])
  const a = room.request('quality', 'media', { topic: 'keyboard' })
  const b = room.request('quality', 'baixa', { topic: 'rollback' })

  assert.equal(a.topic, 'keyboard')
  assert.equal(b.topic, 'rollback')
  assert.equal(room.state.queue.length, 2)
  assert.equal(room.request('quality', 'alta', { topic: 'keyboard' }), null)
})

test('selective withdrawal and revision only affect the matching topic', () => {
  const room = new Room(['product', 'quality', 'engineering'])
  const keyboard = room.request('quality', 'media', { topic: 'keyboard' })
  const rollback = room.request('quality', 'baixa', { topic: 'rollback' })

  const rollbackV2 = room.revise(rollback, 'alta')
  assert.equal(rollbackV2.topic, 'rollback')
  assert.equal(rollbackV2.version, 2)
  assert.equal(room.state.queue[0], rollbackV2)

  assert.equal(room.withdraw(keyboard), true)
  assert.equal(room.withdraw(rollback), false)
  assert.deepEqual(room.state.queue, [rollbackV2])
})

test('topic survives grant, start, yield, returnTo, and strict Room.fromEvents replay', () => {
  const members = ['product', 'quality', 'engineering']
  const src = new Room(members)
  src.request('quality', 'alta', { topic: 'keyboard' })
  src.request('quality', 'media', { topic: 'rollback' })

  const offer = src.grant()
  assert.equal(offer.topic, 'keyboard')
  const active = src.start(offer, { returnTo: 'product' })
  assert.equal(active.topic, 'keyboard')
  src.yieldTurn(active)
  assert.equal(src.state.pendingReturn, 'product')
  assert.equal(src.resolveReturn({ relevant: true }), 'product')

  const replayed = Room.fromEvents(members, src.events)
  assert.deepEqual(replayed.state, src.state)
  assert.deepEqual(replayed.events, src.events)
})

test('live replication rejects tampered topic on granted event', () => {
  const members = ['product', 'quality']
  const src = new Room(members)
  src.request('quality', 'media', { topic: 'keyboard' })
  src.grant()

  const events = src.events.map(ev => ev.type === 'granted' ? { ...ev, topic: 'other' } : ev)
  assert.throws(() => Room.fromEvents(members, events), RangeError)
})

test('topic validation rejects blank, padded, non-string, and overly long values', () => {
  const room = new Room(['product', 'quality'])
  assert.throws(() => room.request('quality', 'media', { topic: '' }), TypeError)
  assert.throws(() => room.request('quality', 'media', { topic: ' keyboard' }), TypeError)
  assert.throws(() => room.request('quality', 'media', { topic: 123 }), TypeError)
  assert.throws(() => room.request('quality', 'media', { topic: 'x'.repeat(121) }), RangeError)
})

test('request without topic keeps exact legacy event shape', () => {
  const room = new Room(['Lia', 'Rui'])
  room.request('Lia', 'media')
  assert.equal(Object.hasOwn(room.events[0], 'topic'), false)
})
