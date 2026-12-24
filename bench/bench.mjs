import { performance } from 'node:perf_hooks'
import { Room } from '../src/room.mjs'

function benchReplay(count) {
  const members = ['Lia', 'Rui', 'Bia']
  const src = new Room(members)
  for (let i = 0; i < count; i++) {
    const who = members[i % members.length]
    src.impress(who, `observation #${i}`)
  }
  const events = src.events
  const target = new Room(members)
  const t0 = performance.now()
  for (const ev of events) target.apply(ev)
  const ms = performance.now() - t0
  return {
    events: events.length,
    applyMs: Number(ms.toFixed(2)),
    eventsPerSec: Math.round((events.length / ms) * 1000)
  }
}

function benchStaleGrantRejection(trials = 500) {
  let rejected = 0
  for (let i = 0; i < trials; i++) {
    const room = new Room(['host', 'agent'])
    const tok = room.request('agent', 'media', { topic: `t-${i}` })
    room.revise(tok, 'alta') // supersedes tok (v1 -> v2)
    if (room.withdraw(tok) === false) rejected += 1
  }
  return { trials, rejected, rejectionRate: Number((rejected / trials).toFixed(4)) }
}

function benchRevisionFairness(trials = 500) {
  let fair = 0
  for (let i = 0; i < trials; i++) {
    const room = new Room(['lia', 'rui', 'bia'])
    room.request('lia', 'media')
    const rui = room.request('rui', 'incerta')
    room.request('bia', 'media')
    room.grant() // lia
    room.revise(rui, 'media')
    if (room.state.queue[0]?.participant === 'rui') fair += 1
  }
  return { trials, fair, fairnessRate: Number((fair / trials).toFixed(4)) }
}

const report = {
  benchmark: 'recoturn',
  version: '0.1.49',
  node: process.version,
  replay1k: benchReplay(1000),
  replay10k: benchReplay(10000),
  staleGrantRejection: benchStaleGrantRejection(500),
  revisionFairness: benchRevisionFairness(500)
}

console.log(JSON.stringify(report, null, 2))
