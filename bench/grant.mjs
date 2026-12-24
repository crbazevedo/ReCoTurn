// Time for 200 turns, live and replayed, as the room grows. Run: node bench/grant.mjs
import { performance } from 'node:perf_hooks'
import { Room } from '../src/room.mjs'

const TURNS = 200
const median = (values) => values.sort((a, b) => a - b)[values.length >> 1]

function measure(size, fill) {
  const members = Array.from({ length: size }, (_, i) => `p${i}`)
  const room = new Room(members)
  for (const name of members) {
    if (fill === 'impressions') room.impress(name, 'note')
    if (fill === 'queue') room.request(name, 'baixa', { topic: 'waiting' })
  }
  const setup = room.events
  const t0 = performance.now()
  for (let i = 0; i < TURNS; i++) {
    room.request(members[i % size], 'alta')
    room.yieldTurn(room.grant())
  }
  const liveMs = performance.now() - t0
  const copy = Room.fromEvents(members, setup)
  const turns = room.events.slice(setup.length)
  const t1 = performance.now()
  for (const ev of turns) copy.apply(ev)
  return [liveMs, performance.now() - t1]
}

for (const fill of ['idle', 'impressions', 'queue']) {
  for (const size of [10, 1000, 10000]) {
    const runs = Array.from({ length: 5 }, () => measure(size, fill))
    const [live, replay] = [0, 1].map((k) => median(runs.map((r) => r[k])).toFixed(2))
    console.log(`${fill.padEnd(11)} participants=${String(size).padStart(5)}  200 turns: ${live} ms  replay: ${replay} ms`)
  }
}
