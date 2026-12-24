/**
 * SYN-01: Synthetic conversational user personas for deterministic Room evals.
 * Personas specified in TurnMesh `qa-staging-synthetic-spec.md`:
 *  1. Impatient Interrupter (barge-in across 3 turns)
 *  2. Topic-Pivoter (3 abrupt agenda shifts in 4 turns)
 *  3. Quiet Observer (restraint: ambient noise/backchannels trigger 0 turns)
 *  4. Conflicting Council Member (dissent preserved with 100% attribution)
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../src/room.mjs'

test('SYN-01 Persona 1: Impatient Interrupter yields and preserves return window across 3 turns', () => {
  const room = new Room(['Host', 'Interrupter'])
  for (let turn = 1; turn <= 3; turn++) {
    const hostReq = room.request('Host', 'media', { topic: `turn-${turn}` })
    const hostOffer = room.grant()
    const hostActive = room.start(hostOffer)
    assert.equal(hostActive.phase, 'active')
    assert.equal(hostActive.participant, 'Host')

    // Interrupter barges in with urgent request; Host yields with returnTo
    const bargeIn = room.request('Interrupter', 'alta', { topic: `interrupt-${turn}` })
    assert.equal(bargeIn.urgency, 'alta')
    room.yieldTurn(hostActive)
    const intOffer = room.grant()
    assert.equal(intOffer.participant, 'Interrupter')
    const intActive = room.start(intOffer, { returnTo: 'Host' })
    room.yieldTurn(intActive)

    assert.equal(room.state.pendingReturn, 'Host')
    assert.equal(room.resolveReturn({ relevant: true }), 'Host')
    assert.equal(hostReq.participant, 'Host')
  }
})

test('SYN-01 Persona 2: Topic-Pivoter withdraws stale agenda requests across 3 abrupt shifts', () => {
  const room = new Room(['Mod', 'Pivoter'])
  const topics = ['budget', 'hiring', 'outage', 'roadmap']
  let activeTopicReq = null

  for (let i = 0; i < topics.length; i++) {
    const nextTopic = topics[i]
    if (activeTopicReq) {
      assert.equal(room.withdraw(activeTopicReq), true)
    }
    activeTopicReq = room.request('Pivoter', i === 0 ? 'media' : 'alta', { topic: nextTopic })
  }

  assert.equal(room.state.queue.length, 1)
  const offer = room.grant()
  assert.equal(offer.id, activeTopicReq.id)
  assert.equal(offer.topic, 'roadmap')
})

test('SYN-01 Persona 3: Quiet Observer (restraint) produces zero unsolicited turns', () => {
  const room = new Room(['Host', 'Observer'])
  const ambientInputs = [
    'silence 8s',
    'ambient room noise',
    'backchannel: uhum',
    'backchannel: mm-hmm'
  ]
  for (const note of ambientInputs) {
    room.impress('Observer', note)
  }
  assert.equal(room.state.queue.length, 0)
  assert.equal(room.grant(), null)
})

test('SYN-01 Persona 4: Conflicting Council Member preserves attribution and dissent', () => {
  const room = new Room(['Mod', 'Majority', 'Dissenter'])
  room.impress('Majority', 'position: ship v1.0 immediately')
  room.impress('Dissenter', 'dissent: hold until replay test passes')

  room.request('Majority', 'media', { topic: 'release-vote' })
  room.request('Dissenter', 'media', { topic: 'release-vote' })

  const seen = []
  for (let i = 0; i < 2; i++) {
    const offer = room.grant()
    assert.ok(offer)
    const active = room.start(offer)
    seen.push(active.participant)
    room.yieldTurn(active)
  }

  assert.deepEqual(seen.sort(), ['Dissenter', 'Majority'])
  const impressions = room.events.filter((e) => e.type === 'impressed')
  assert.equal(impressions.length, 2)
  assert.ok(impressions.some((e) => e.participant === 'Dissenter' && /dissent/.test(e.text)))
})
