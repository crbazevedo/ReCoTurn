import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { Room } from '../src/room.mjs'

function hashRoom(room) {
  return createHash('sha256')
    .update(JSON.stringify({ state: room.state, events: room.events }))
    .digest('hex')
}

test('S1: mid-utterance interruption yields with returnTo window', () => {
  const room = new Room(['Lia', 'Rui'])
  const liaReq = room.request('Lia', 'media')
  const liaOffer = room.grant()
  const liaActive = room.start(liaOffer)
  assert.equal(liaActive.phase, 'active')
  assert.equal(liaActive.participant, 'Lia')

  // Rui issues urgent request while Lia speaks; Lia yields with returnTo
  const ruiReq = room.request('Rui', 'alta')
  assert.equal(ruiReq.urgency, 'alta')
  room.yieldTurn(liaActive)
  const ruiOffer = room.grant()
  assert.equal(ruiOffer.participant, 'Rui')
  const ruiActive = room.start(ruiOffer, { returnTo: 'Lia' })
  room.yieldTurn(ruiActive)
  assert.equal(room.state.pendingReturn, 'Lia')
  assert.equal(room.resolveReturn({ relevant: true }), 'Lia')
  assert.equal(liaReq.participant, 'Lia')
})

test('S2: topic pivot lets queued listener withdraw stale topic request', () => {
  const room = new Room(['Host', 'Analyst'])
  const oldReq = room.request('Analyst', 'media', { topic: 'pricing' })
  const newReq = room.request('Analyst', 'alta', { topic: 'outage' })
  assert.equal(room.withdraw(oldReq), true)
  const offer = room.grant()
  assert.equal(offer.id, newReq.id)
  assert.equal(offer.topic, 'outage')
})

test('S3: stale grant / withdraw / start rejected after revise(v1 -> v2)', () => {
  const room = new Room(['Host', 'Dev'])
  const v1 = room.request('Dev', 'media')
  const v2 = room.revise(v1, 'alta')
  assert.equal(v2.version, 2)
  assert.equal(room.withdraw(v1), false)
  const offer = room.grant()
  assert.equal(offer.version, 2)
  assert.equal(room.start(v1), null)
  const before = hashRoom(room)
  const staleGrant = { seq: room.events.length + 1, type: 'granted', id: v1.id, participant: 'Dev', version: 1, urgency: 'media' }
  assert.throws(() => room.apply(staleGrant), RangeError)
  assert.equal(hashRoom(room), before)
})

test('S4: urgent alta request preempts earlier media/incerta in queue order', () => {
  const room = new Room(['Host', 'A', 'B', 'C'])
  room.request('A', 'incerta')
  room.request('B', 'media')
  const urgent = room.request('C', 'alta')
  assert.equal(room.state.queue[0].id, urgent.id)
  assert.equal(room.grant().participant, 'C')
})

test('S5: restraint — impress() alone creates zero requests or grants', () => {
  const room = new Room(['Host', 'Observer'])
  room.impress('Observer', 'ambient noise only, staying silent')
  assert.equal(room.state.queue.length, 0)
  assert.equal(room.grant(), null)
})

test('S6: LLM Council conflicting impressions serialize cleanly via grant()', () => {
  const room = new Room(['Mod', 'Agent1', 'Agent2'])
  room.impress('Agent1', 'hypothesis: roll back release')
  room.impress('Agent2', 'hypothesis: patch forward')
  room.request('Agent1', 'media')
  room.request('Agent2', 'media')
  const first = room.grant()
  assert.ok(first)
  // Cannot grant a second turn until the offered turn is started & yielded
  assert.equal(room.grant(), null)
  const active = room.start(first)
  room.yieldTurn(active)
  const second = room.grant()
  assert.ok(second && second.participant !== first.participant)
})

test('S7: duplicate / replayed event preserves exact state hash', () => {
  const members = ['Host', 'A']
  const src = new Room(members)
  src.request('A', 'media')
  src.grant()
  const before = hashRoom(src)
  assert.throws(() => src.apply(src.events[0]), RangeError)
  assert.equal(hashRoom(src), before)
  const replayed = Room.fromEvents(members, src.events)
  assert.equal(hashRoom(replayed), before)
})

test('S8: pending-return expires automatically on subsequent grant()', () => {
  const room = new Room(['A', 'B', 'C'])
  room.request('A', 'media')
  const aOffer = room.grant()
  const aActive = room.start(aOffer, { returnTo: 'B' })
  room.yieldTurn(aActive)
  assert.equal(room.state.pendingReturn, 'B')
  room.request('C', 'alta')
  const cOffer = room.grant()
  assert.equal(cOffer.participant, 'C')
  assert.equal(room.state.pendingReturn, null)
  assert.ok(room.events.some((ev) => ev.type === 'returnExpired'))
})

test('S9: graceful de-escalation media -> incerta -> baixa keeps id and yields order', () => {
  const room = new Room(['Host', 'A', 'B'])
  const a1 = room.request('A', 'media')
  room.request('B', 'media')
  const a2 = room.revise(a1, 'incerta')
  const a3 = room.revise(a2, 'baixa')
  assert.equal(a3.id, a1.id)
  assert.equal(a3.version, 3)
  assert.equal(room.grant().participant, 'B')
})
