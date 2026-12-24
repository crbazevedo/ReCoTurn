import { closeSync, fsyncSync, openSync } from 'node:fs'
import { Room } from './room.mjs'

const URGENCY_RANK = { alta: 0, media: 1, incerta: 2, baixa: 3 }
const REQUEST_ATTITUDES = new Set(['intervir', 'sinalizar', 'esclarecer'])

function summarize(impressao, alvo) {
  const raw = `${alvo}: ${impressao.posicao || impressao.evidencia || 'note'}`
  return raw.replace(/\s+/gu, ' ').trim().slice(0, 280)
}

function normalizeUrgency(value) {
  return Object.hasOwn(URGENCY_RANK, value) ? value : 'incerta'
}

/**
 * Multi-topic moderated room built directly on ReCoTurn's native `topic` support.
 * Demonstrates reflection without queuing, concurrent topics per participant,
 * selective withdrawal, human override, and async negotiation with token revalidation.
 */
export class OficinaRoom {
  #room
  #humanPressed = false

  constructor(participants, room = null) {
    this.#room = room || new Room(participants)
  }

  /**
   * Reconstructs an OficinaRoom from an event log. Revise and withdraw look the
   * request up in the queue, so they work after replay.
   */
  static fromEvents(participants, events) {
    return new OficinaRoom(participants, Room.fromEvents(participants, events))
  }

  get room() { return this.#room }
  get events() { return this.#room.events }
  get state() { return this.#room.state }
  get humanPressed() { return this.#humanPressed }

  setHumanPressed(pressed) {
    this.#humanPressed = Boolean(pressed)
  }

  #key(autor, alvo) {
    return `${autor}\0${alvo.toLowerCase()}`
  }

  /** The request really queued for this key; a copy kept here would go stale when the room is used directly. */
  #queued(key, topic) {
    const same = this.#room.state.queue.filter(req => req.topic && this.#key(req.participant, req.topic) === key)
    return same.find(req => req.topic === topic) ?? same[0]
  }

  activeTargets(autor) {
    return this.#room.state.queue
      .filter(req => req.participant === autor)
      .map(req => ({ autor: req.participant, alvo: req.topic, urgency: req.urgency, id: req.id, version: req.version }))
  }

  register(entrada, resultado) {
    const { autor, impressao } = entrada
    const { atitude } = resultado
    if (!autor || !impressao?.alvo) throw new TypeError('autor and impressao.alvo are required')

    const key = this.#key(autor, impressao.alvo)
    const urgency = normalizeUrgency(impressao.urgencia)
    this.#room.impress(autor, summarize(impressao, impressao.alvo))

    if (atitude === 'retirar' || impressao.estado === 'retirada') {
      this.#room.withdraw(this.#queued(key, impressao.alvo))
      return { action: 'withdrawn', alvo: impressao.alvo }
    }

    if (!REQUEST_ATTITUDES.has(atitude)) {
      return { action: 'impressed_only', alvo: impressao.alvo }
    }

    const current = this.#queued(key, impressao.alvo)
    if (current) {
      const next = this.#room.revise(current, urgency)
      return { action: 'revised', token: next }
    }

    const token = this.#room.request(autor, urgency, { topic: impressao.alvo })
    return { action: 'requested', token }
  }

  async negotiateNext(negotiateFn, { returnTo } = {}) {
    const [snapshot] = this.#room.state.queue
    if (!snapshot || this.#room.state.turn || this.#humanPressed) {
      return { granted: false, reason: this.#humanPressed ? 'human_active' : 'unavailable' }
    }

    const result = await negotiateFn({
      participant: snapshot.participant,
      alvo: snapshot.topic,
      token: snapshot,
    })

    if (this.#humanPressed) return { granted: false, reason: 'human_interrupted' }
    const [currentHead] = this.#room.state.queue
    if (currentHead !== snapshot) {
      return { granted: false, reason: 'stale_token' }
    }
    if (!result || !['ceder', 'breve'].includes(result.acao)) {
      return { granted: false, reason: 'declined' }
    }

    // Check before granting: start() throws on a bad returnTo, which would leave the floor taken.
    if (returnTo && (!this.#room.state.participants.includes(returnTo) || returnTo === snapshot.participant)) {
      throw new RangeError('O titular anterior deve ser outro participante da sala')
    }
    const offer = this.#room.grant()
    if (!offer || offer.id !== snapshot.id) {
      return { granted: false, reason: 'queue_changed' }
    }
    const active = returnTo
      ? this.#room.start(offer, { returnTo })
      : this.#room.start(offer)

    return { granted: true, offer, active, acao: result.acao, alvo: snapshot.topic }
  }

  yieldCurrent(turn) {
    return this.#room.yieldTurn(turn)
  }

  resolveReturn(relevant) {
    return this.#room.resolveReturn({ relevant })
  }
}

import { loadRoom } from './store.mjs'

/**
 * ReCoTurn v0.2.0 crash-replay helper (`RCT-06`, Grok spec):
 * Reconstructs an `OficinaRoom` from a JSONL log
 * managed by `store.mjs`. Missing file returns a fresh `OficinaRoom`.
 */
export function loadOficinaRoom(participants, filePath) {
  const room = loadRoom(filePath, participants)
  return OficinaRoom.fromEvents(participants, room.events)
}

import { append } from './store.mjs'

/**
 * ReCoTurn v0.2.0 auto-persisting JSONL wrapper (`RCT-09`):
 * Opens or recovers an `OficinaRoom` from `filePath` and exposes `sync()` to
 * append only newly emitted events to disk (idempotent cursor tracking).
 */
export function openOficinaRoom(participants, filePath) {
  const room = loadOficinaRoom(participants, filePath)
  let persistedCount = room.events.length
  let unsure = false // the last write failed, and part or all of it may be in the file

  // Drops a line written halfway. A line written whole is flushed again, and only then counts.
  function settle(ev) {
    const saved = loadRoom(filePath, participants).events[persistedCount]
    if (saved && JSON.stringify(saved) === JSON.stringify(ev)) {
      const fd = openSync(filePath, 'r+')
      try { fsyncSync(fd) } finally { closeSync(fd) }
      persistedCount += 1
    }
    unsure = false
  }
  return {
    room,
    get persistedCount() {
      return persistedCount
    },
    sync() {
      const evs = room.events
      const from = persistedCount
      // Counted one by one, so a failure midway never writes an event twice.
      while (persistedCount < evs.length) {
        if (unsure) { settle(evs[persistedCount]); continue }
        try {
          append(filePath, evs[persistedCount])
        } catch (err) {
          unsure = !(err instanceof RangeError) // a refusal writes nothing
          throw err
        }
        persistedCount += 1
      }
      return persistedCount - from
    }
  }
}
