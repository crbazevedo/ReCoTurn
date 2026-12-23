# ReCoTurn — Local SDK (`0.1.49`)

[![CI](https://github.com/crbazevedo/ReCoTurn/actions/workflows/ci.yml/badge.svg)](https://github.com/crbazevedo/ReCoTurn/actions/workflows/ci.yml)
[![Docs](https://img.shields.io/badge/docs-GitHub%20Pages-106452)](https://crbazevedo.github.io/ReCoTurn/)

Minimal, zero-dependency, event-sourced turn-coordination room for humans and AI agents.

## Exports
- `.` (`./room.mjs`) — `Room` class
- `./store` (`./store.mjs`) — optional single-writer JSONL persistence (`append`, `loadRoom`)

## Core API (`Room`)
- `impress(participant, text)` — record a concise impression (trimmed, max 280 chars) without granting a turn
- `request(participant, urgency = 'media')` — request a turn (`alta | media | incerta | baixa`)
- `revise(request, urgency)` / `withdraw(request)` — update or cancel an active pending request
- `grant()` — explicitly grant the next queued turn (emits `returnExpired` before `granted` if a `pendingReturn` window was open)
- `start(grant, { returnTo })` / `yieldTurn(turn)` / `resolveReturn({ relevant, turn })`
- `Room.fromEvents(participants, events)` — reconstruct a live room from a validated event log
- `room.apply(event)` — strict, atomic `O(1)` single-event application for replay and live replication
- `room.subscribe(listener, { fromSeq })` — FIFO non-reentrant event subscription with catch-up cursor, async rejection isolation, and subscription-identity `off()`

## JSONL Persistence Recipe (`./store`)
```js
import { append, loadRoom } from './store.mjs'

const room = loadRoom('room.jsonl', ['Lia', 'Rui', 'Bia'])
let failure = null
const persist = (ev) => {
  if (failure) return
  try { append('room.jsonl', ev) } catch (err) { failure = err }
}
room.subscribe(persist)
```

## Verification
```bash
npm test
```
All `88` tests pass with zero external dependencies (`Node >= 24`).
