# ReCoTurn

[![CI](https://github.com/crbazevedo/ReCoTurn/actions/workflows/ci.yml/badge.svg)](https://github.com/crbazevedo/ReCoTurn/actions/workflows/ci.yml)
[![Docs](https://img.shields.io/badge/docs-GitHub%20Pages-106452)](https://crbazevedo.github.io/ReCoTurn/)

**Everyone listens. Everyone thinks in parallel. Only the right participant takes the floor.**

A minimal, zero-dependency, event-sourced turn-coordination room for humans and AI agents.

## Why ReCoTurn?

Live multi-agent conversations break when listening, reasoning, and speaking are fused into one blocking loop:

| Problem | Direct ReCoTurn Answer |
|---|---|
| **Agents interrupt humans** | `impress()` records tentative thoughts *without* claiming a turn — separating thinking from speaking. |
| **Replies go stale mid-conversation** | Agents `revise()` urgency or `withdraw()` pending requests as new chunks arrive, before ever speaking. |
| **Agents talk over each other** | A decoupled room moderator grants the floor explicitly (`grant()` → `start()` → `yieldTurn()`), backed by a replayable event log. |

## Cognitive Pipeline

```text
  [Agent Reasoning]                                      [ReCoTurn SDK]
  listen continuously ──► impress() ──► hypothesis ──► request(urgency, topic?)
                                           │
                                           ├── revise()   (re-rank before speaking)
                                           ├── withdraw() (drop stale ideas cleanly)
                                           ▼
                                   grant() ─► start(returnTo?) ─► yieldTurn()
                                           └─► append-only event log (replay via apply)
```

## Parallel Conversation Timeline

```text
  Time ────────────────────────────────────────────────────────────────►
  Human     : ████ speaking "Wait — let's discuss outage, not pricing" ██
  Agent A   : ·· impress("pricing") ·· request(media) ·· withdraw() ✗
  Agent B   : ·· impress("outage")  ·· request(alta)  ·············► ████ speaks
  Room Log  : [impressed] [requested] [impressed] [requested] [withdrawn] [granted]
```

## 15-Line Quickstart

Requires **Node.js >= 24**. Zero runtime dependencies.

```js
import { Room } from './src/room.mjs'

const room = new Room(['Human', 'A', 'B'])

room.impress('A', 'draft note on pricing')          // thinks silently, no turn claimed
const old = room.request('A', 'media', { topic: 'pricing' })
const urgent = room.request('B', 'alta', { topic: 'outage' })

room.withdraw(old)                                  // A drops the stale reply
const offer = room.grant()                          // B takes the floor
const turn = room.start(offer, { returnTo: 'Human' })
room.yieldTurn(turn)
room.resolveReturn({ relevant: true })              // clean return window to Human
```

## When a Human Cuts In

Call `interrupt()` only when a person takes the floor. An "uh-huh" calls nothing, or becomes `impress()`; an agent that disagrees uses `request()`. The room does not know who is human: your app decides.

```js
room.subscribe((ev) => {
  if (ev.type === 'interrupted') stopAudio(ev.interrupted) // id of the turn that ended
})

const human = room.interrupt(room.state.turn, 'Human')   // null if no turn is in progress
// ... the human speaks, then:
room.yieldTurn(human)
const name = room.resolveReturn({ relevant: true })      // only the name of who was cut off
if (name) {
  const cut = room.events.find((ev) => ev.type === 'interrupted' && ev.id === human.id)
  const { urgency, topic } = room.events.findLast((ev) => ev.id === cut.interrupted) // as last revised
  room.request(name, urgency, { topic })                 // back in the queue, same topic
}
```

`interrupted` ends one turn and opens the next, with no `yielded`, `granted` or `started`. The queue is untouched: a request the human already had stays there, even without a topic (an exception to `request()`, which never queues a duplicate of the current turn). If they have already said it, call `withdraw()`.

### Overlap Gate (`./gate`)

`gate({ text, durationMs?, keptSpeaking? }, { ease? })` is a pure PT/EN helper returning `{ action: 'yield' | 'ignore' | 'unsure', reason }`. Raise `ease` (`0..1`, default `0.5`) to give way more easily; when words cannot settle it, it answers `'unsure'`.

### Benchmark Your Decision

`node bench/interrupt.mjs` scores four policies (always yield, never yield, a word list, and `gate`) on scripted conversations with 2 to 5 speakers. To score your own, sync or async:

```js
import { benchInterrupt } from './bench/interrupt.mjs'

const decide = ({ participant, text }, { speaker, saying, participants, history }) => text.startsWith('wait')
console.log(JSON.stringify(await benchInterrupt(decide), null, 2)) // true yields the floor
```

It reports how often the floor was yielded to real interruptions (higher is better) and to backchannels like "uh-huh" (lower is better), always apart. **Both the benchmark set and the held-out gate set in `test/gate.test.mjs` are small, synthetic, and hand-written: the numbers say nothing about real speech or audio.** `saying` is the speaker's whole line, and the floor always goes back to them, so every policy hears the same script. Motivated by [arXiv:2610.20172](https://arxiv.org/abs/2610.20172); not a reproduction of it.

## Saving Events

A listener's error never reaches the call that emitted the event: pass `onError`. Without it, the error is only a process warning.

```js
import { Room } from './src/room.mjs'
import { append, loadRoom } from './src/store.mjs'

const file = 'room.jsonl'
const room = loadRoom(file, ['Human', 'A'])
let refused = null
room.subscribe((ev) => { if (!refused) append(file, ev) }, { onError: (err) => { refused = err } })

room.impress('A', 'draft note')
if (refused) throw refused // not saved: discard this room, loadRoom again and redo the work
```

## Cost of a Turn

`node bench/grant.mjs` times 200 turns (`request`, `grant`, `yieldTurn`) and their replay through `apply()`. Measured on Node 24.24 (macOS) with 10, 1,000 and 10,000 participants, with and without an impression or a waiting request from each: **0.1–0.4 ms per 200 turns**, with no growth as the room grows. Timings vary by machine.

Granting does not copy participants or impressions, or sort the queue; its cost is logarithmic in queue length (amortized). Reading `room.state` still copies everything and sorts, so avoid it on every event in a big room.

## What ReCoTurn Owns vs. Your App

- **ReCoTurn owns:** turn protocol, urgency queue, revision/withdrawal validity, `pendingReturn` windows, strict `apply()`, deterministic `fromEvents()` replay, and single-writer JSONL persistence (`src/store.mjs`, exported as `./store`). A session that missed another session's writes is refused: stop at the first refusal and reopen the room. Simultaneous writers are not supported.
- **Your app owns:** audio/text transport (WebRTC, Gemini Live, chat), LLM/decision prompts, UI rendering, and authentication.

## Repository Layout

- Core runtime: `src/room.mjs`, `src/store.mjs`, `src/oficina-adapter.mjs`, `src/gate.mjs` (plus matching `.d.ts` declarations and backward-compatible subpath exports).
- `examples/` · `bench/` · `demo/` · `test/` · `verify.mjs`
- `node examples/example-stale-session.mjs`: a stale session is refused, reopens and continues.

## Docs & Links

- **GitHub Pages (manifesto, architecture, tutorials, use-case archetypes):** [crbazevedo.github.io/ReCoTurn](https://crbazevedo.github.io/ReCoTurn/)
- **README Editorial Guidelines:** [`docs/readme-guidelines.md`](docs/readme-guidelines.md)
- **Changelog:** [`CHANGELOG.md`](CHANGELOG.md) · **Verify:** `npm test && npm run verify`
