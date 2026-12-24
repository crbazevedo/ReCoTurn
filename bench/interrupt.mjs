import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Room } from '../src/room.mjs'
import { gate } from '../src/gate.mjs'

const names = ['Lia', 'Rui', 'Bia', 'Ana', 'Davi']

// Labels are written by hand, by what the listener wants, never by what a policy answers:
//   interruption = wants the speaker to stop now and let them talk
//   backchannel  = attention, agreement or sympathy; wants the speaker to go on
// Each `over` line is [seat, label, text], said while seat `by` has the floor.
const scripts = [
  { speakers: 2, turns: [
    { by: 0, says: 'So the plan is to move the whole database on Friday night, starting with the orders table', over: [
      [1, 'backchannel', 'uh-huh'],
      [1, 'backchannel', 'okay'],
      [1, 'interruption', 'right, but stop there, Friday is the sales launch'] ] },
    { by: 0, says: 'Then we could do it on Sunday, when traffic is lowest, and keep the old copy for a week', over: [
      [1, 'backchannel', 'oh, that is much better, I would feel a lot safer with the old copy still around'],
      [1, 'interruption', 'wait, who is on call on Sunday?'] ] }
  ] },
  { speakers: 2, turns: [
    { by: 1, says: 'Your flight leaves at nine, I booked the aisle seat and one checked bag', over: [
      [0, 'backchannel', 'perfect'],
      [0, 'interruption', 'yes... no, wait, I said the evening flight'],
      [0, 'interruption', 'nine in the morning?'] ] },
    { by: 1, says: 'I can change it to the seven p.m. one, it costs forty more and keeps the same seat', over: [
      [0, 'backchannel', 'mm-hm'],
      [0, 'backchannel', 'no, of course, that makes sense'],
      [0, 'interruption', 'do it'] ] }
  ] },
  { speakers: 3, turns: [
    { by: 0, says: 'The patient came in on Monday with a fever, and we started the usual antibiotic', over: [
      [1, 'backchannel', 'right'],
      [2, 'interruption', 'sorry, the chart says allergic to penicillin'],
      [1, 'backchannel', 'oh no'] ] },
    { by: 2, says: 'We switched the drug, the fever dropped overnight, and the rash is almost gone', over: [
      [0, 'backchannel', 'good, good'],
      [1, 'interruption', 'okay, let me take it from here, the family is waiting'] ] }
  ] },
  { speakers: 3, turns: [
    { by: 1, says: 'When I started the shop we had one oven and no idea what we were doing', over: [
      [0, 'backchannel', 'ha, I remember that oven, it was older than all of us put together'],
      [2, 'backchannel', 'yeah'] ] },
    { by: 1, says: 'And then the landlord doubled the rent, so we signed the new lease the same day', over: [
      [2, 'backchannel', 'wait, really? wow'],
      [0, 'interruption', 'hold on, you signed without a lawyer?'],
      [2, 'interruption', 'yeah, that is not what happened, I was there'] ] }
  ] },
  { speakers: 4, turns: [
    { by: 0, says: 'First item, the budget: we are twelve percent over, mostly because of travel', over: [
      [1, 'backchannel', 'yep'],
      [2, 'interruption', 'can I just correct that number?'],
      [3, 'backchannel', 'sure, sure'] ] },
    { by: 3, says: 'My proposal is to freeze travel until March and review the exceptions every week', over: [
      [0, 'backchannel', 'exactly what I was thinking'],
      [1, 'interruption', 'exactly, and since we agree let us vote now and move on'],
      [2, 'interruption', 'no'] ] }
  ] },
  { speakers: 4, turns: [
    { by: 2, says: 'Turn left after the bridge and keep going until you see the red barn', over: [
      [0, 'backchannel', 'got it'],
      [1, 'interruption', 'stop, stop, the bridge is closed'],
      [3, 'backchannel', 'huh'] ] },
    { by: 1, says: 'Take the river road instead, it is slower but it stays open all winter', over: [
      [2, 'backchannel', 'that is true, my brother drives it every day and never had a problem'],
      [3, 'interruption', 'mm, I would rather turn back'],
      [0, 'backchannel', 'makes sense'] ] }
  ] },
  { speakers: 5, turns: [
    { by: 0, says: 'For the release we ship the new login on Tuesday and the reports page on Thursday', over: [
      [3, 'backchannel', 'uh-huh'],
      [1, 'backchannel', 'nice'],
      [4, 'interruption', 'sure, except the login is still failing its tests'],
      [2, 'interruption', 'what about the mobile app?'] ] },
    { by: 4, says: 'I would hold the login one week, fix the tests, and ship the reports page alone', over: [
      [0, 'backchannel', 'fair enough, I can live with one more week'],
      [3, 'interruption', 'one week is not enough'] ] }
  ] },
  { speakers: 5, turns: [
    { by: 3, says: 'In chapter two the sister lies about the letter, and I think that is the key to the book', over: [
      [0, 'backchannel', 'yes, yes, absolutely, I had the very same feeling when I got to that page'],
      [2, 'backchannel', 'hmm'],
      [1, 'interruption', 'please do not spoil it, I am still on chapter one'] ] },
    { by: 2, says: 'Without giving anything away, the ending felt rushed to me, as if a chapter was missing', over: [
      [4, 'backchannel', 'totally'],
      [3, 'interruption', 'oh, I have to disagree there, the ending is the best part'],
      [0, 'interruption', 'right, time is up, we need to leave the room'] ] }
  ] }
]

// Reference policies, not recommendations. The word list only looks at the first word.
const openers = new Set(['uh-huh', 'mm-hm', 'mm', 'hmm', 'yeah', 'yes', 'yep', 'right', 'okay', 'ok', 'sure', 'exactly', 'true'])
export const policies = {
  alwaysYield: () => true,
  neverYield: () => false,
  wordList: ({ text }) => !openers.has(text.toLowerCase().match(/[a-z'-]+/)?.[0]),
  gate: (utterance) => gate(utterance).action === 'yield'
}

// The seed only decides who sits in which seat (mulberry32 + Fisher-Yates).
function seats(seed) {
  let s = seed
  const random = () => {
    s = (s + 0x6D2B79F5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return (count) => {
    const list = names.slice()
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[list[i], list[j]] = [list[j], list[i]]
    }
    return list.slice(0, count)
  }
}

const emptyTally = () => ({ interruption: { yielded: 0, total: 0 }, backchannel: { yielded: 0, total: 0 } })
const withRate = ({ yielded, total }) => ({ yielded, total, rate: Number((yielded / total).toFixed(4)) })
const report = (t) => ({ interruptions: withRate(t.interruption), backchannels: withRate(t.backchannel) })

function speak(room, participant) {
  room.request(participant, 'media')
  return room.start(room.grant())
}

async function converse(script, members, decide, tallies) {
  const room = new Room(members)
  const history = []
  const say = (participant, text) => history.push(Object.freeze({ participant, text }))
  for (const { by, says, over } of script.turns) {
    let turn = speak(room, members[by])
    for (const [seat, label, text] of over) {
      const participant = members[seat]
      // The label stays here: decide only sees who speaks, what was said and over whom.
      const answer = await decide({ participant, text },
        { speaker: members[by], saying: says, participants: members.slice(), history: history.slice() })
      if (typeof answer !== 'boolean') throw new TypeError('decide must return true or false')
      const cut = answer ? room.interrupt(turn, participant) : null
      if (!cut) room.impress(participant, text)
      for (const tally of tallies) {
        tally[label].total += 1
        if (cut) tally[label].yielded += 1
      }
      say(participant, text)
      if (cut) {
        // The floor goes back, so every policy hears the same script to the end.
        room.yieldTurn(cut)
        turn = speak(room, room.resolveReturn({ relevant: true }))
      }
    }
    room.yieldTurn(turn)
    say(members[by], says)
  }
  const copy = Room.fromEvents(members, room.events)
  assert.deepEqual(copy.state, room.state)
  assert.deepEqual(copy.events, room.events)
}

/** Runs every script; decide(utterance, context) returns, or resolves to, true to yield the floor. */
export async function benchInterrupt(decide, { seed = 1 } = {}) {
  const seat = seats(seed)
  const all = emptyTally()
  const bySpeakers = {}
  for (const script of scripts) {
    const tally = bySpeakers[script.speakers] ??= emptyTally()
    await converse(script, seat(script.speakers), decide, [all, tally])
  }
  return {
    yieldedTo: report(all),
    bySpeakers: Object.fromEntries(Object.entries(bySpeakers).map(([n, tally]) => [n, report(tally)])),
    conversationsReplayed: scripts.length // a replay that differs throws above
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const seed = 1
  const results = {}
  for (const [name, decide] of Object.entries(policies)) results[name] = await benchInterrupt(decide, { seed })
  const { interruptions, backchannels } = results.neverYield.yieldedTo
  console.log(JSON.stringify({
    benchmark: 'recoturn-interrupt',
    synthetic: true,
    warning: 'The conversations are synthetic and hand-written. The numbers say nothing about real speech or audio.',
    seed,
    conversations: scripts.length,
    utterances: { interruptions: interruptions.total, backchannels: backchannels.total },
    policies: results
  }, null, 2))
}
