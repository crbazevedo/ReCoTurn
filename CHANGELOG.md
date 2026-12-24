# ReCoTurn Changelog

## Unreleased
- Giving the floor no longer slows down as the room grows (`RCT-25`): `grant()` and `apply()` of `granted` read the head of a heap instead of copying the room and sorting the queue. Queue order, events and replay are unchanged. Added `bench/grant.mjs`.
- Listener errors are no longer swallowed (`RCT-26`): they go to the new `subscribe(listener, { onError })`, or become a process warning. The other listeners and the room are unaffected. The README shows how to save events and notice a refused write.
- Oficina adapter keeps log and turn usable after failures: `sync()` recovers from a write that failed halfway or right after landing, `negotiateNext` rejects a bad `returnTo` before granting, and `register` revises or withdraws the request really in the queue, even when its own token is stale (`RCT-17`).
- `append` refuses an event that is not the next one in the log, so a session that missed another session's writes can't corrupt it (`RCT-15`). Simultaneous writers are still not supported.
- `openOficinaRoom().sync()` counts each event as it is written, so a failure midway no longer writes events twice.
- Aligned the `Room` and `OficinaRoom` type declarations with the runtime, without the `[key: string]: unknown` escape hatch in `OficinaRoom`, and added a type sample checked by CI.
- Added `room.interrupt(turn, by)`: ends the current turn and gives `by` the floor in a single `interrupted` event, with `returnTo` set to whoever was cut off (`RCT-18`).
- Added `bench/interrupt.mjs`: scores a decision function on real interruptions and on backchannels, apart, with synthetic conversations (`RCT-20`).
- Added `src/gate.mjs` (`./gate`): pure PT/EN overlap gate (`yield`, `ignore`, `unsure`) with an `ease` dial (`RCT-23`), wired into `bench/interrupt.mjs`.
- Existing logs replay unchanged; older versions reject logs containing `interrupted` instead of misreading them.

## 0.1.48
- Consolidated `README.md` and added `CHANGELOG.md` covering `0.1.30`–`0.1.47` (`TM-006`).

## 0.1.47
- Added optional zero-dependency JSONL persistence module `store.mjs` (`append`, `loadRoom`).
- Truncates incomplete trailing crash bytes only after committed lines validate cleanly via `Room.fromEvents`.
- Added subpath export `"./store": "./store.mjs"`.

## 0.1.46
- Fixed catch-up reentrancy in `subscribe({ fromSeq })` using `ownsFlush / #flushing` + `#outbox` drain.
- Enforced subscription-identity checks (`#listeners.get(fn) === entry`) in `#deliver`, catch-up, and `off()`.

## 0.1.45
- Introduced per-subscription cursor (`Map<fn, { fn, lastSeq }>`) and unified `#deliver()`.
- Captured `apply()` return index before mutators run.

## 0.1.44
- Made `#flush()` non-reentrant FIFO; captured `grant()`/`start()` return objects before flush; isolated async listener rejections.
- Added `subscribe(listener, { fromSeq })` catch-up option.

## 0.1.43
- Added `room.subscribe(listener)` with unsubscribe `off()` and synchronous error isolation.
- Hardened `apply()` to `O(1)` return, contiguous IDs, strict `version`, and rejecting `returnExpired` on empty queue.

## 0.1.42
- Added strict, atomic `room.apply(event)` and unified `Room.fromEvents` over it, closing 5 tampered-log bugs.

## 0.1.41
- Added `Room.fromEvents(participants, events)`.

## 0.1.40
- Added explicit `returnExpired` event emitted by `grant()` before `granted` when closing an open `pendingReturn` window.

## 0.1.30–0.1.39
- Completed `restore-from-incerta` triad (`0.1.29`–`0.1.31`), `pendingReturn` quartet (`0.1.32`–`0.1.35`), and boundary checks (`0.1.36`–`0.1.39`).
