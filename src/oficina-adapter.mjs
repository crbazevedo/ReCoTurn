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
  #tokens = new Map() // `${autor}\0${alvoKey}` -> frozen Room token
  #humanPressed = false

  constructor(participants, room = null) {
    this.#room = room || new Room(participants)
    this.#hydrateTokens()
  }

  /**
   * Reconstructs an OficinaRoom from an event log while hydrating `#tokens`
   * from queued requests so revise/withdraw still work after replay.
   */
  static fromEvents(participants, events) {
    return new OficinaRoom(participants, Room.fromEvents(participants, events))
  }

  #hydrateTokens() {
    this.#tokens.clear()
    for (const req of this.#room.state.queue) {
      if (req.topic) {
        this.#tokens.set(this.#key(req.participant, req.topic), req)
      }
    }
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
      const token = this.#tokens.get(key)
      if (token) {
        this.#room.withdraw(token)
        this.#tokens.delete(key)
      }
      return { action: 'withdrawn', alvo: impressao.alvo }
    }

    if (!REQUEST_ATTITUDES.has(atitude)) {
      return { action: 'impressed_only', alvo: impressao.alvo }
    }

    const prev = this.#tokens.get(key)
    if (prev) {
      let next = this.#room.revise(prev, urgency)
      if (!next) {
        // Stored token is stale: revise the request that is really queued, if any.
        const current = this.#room.state.queue.find(req => req.topic && this.#key(req.participant, req.topic) === key)
        next = current ? this.#room.revise(current, urgency) : null
      }
      if (next) {
        this.#tokens.set(key, next)
        return { action: 'revised', token: next }
      }
      this.#tokens.delete(key) // request is gone (granted or withdrawn): fall through to a fresh one
    }

    const token = this.#room.request(autor, urgency, { topic: impressao.alvo })
    if (token) this.#tokens.set(key, token)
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
    if (returnTo !== undefined && (!this.#room.state.participants.includes(returnTo) || returnTo === snapshot.participant)) {
      throw new RangeError('O titular anterior deve ser outro participante da sala')
    }
    const offer = this.#room.grant()
    if (!offer || offer.id !== snapshot.id) {
      return { granted: false, reason: 'queue_changed' }
    }
    const active = returnTo
      ? this.#room.start(offer, { returnTo })
      : this.#room.start(offer)

    if (snapshot.topic) this.#tokens.delete(this.#key(snapshot.participant, snapshot.topic))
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
 * Reconstructs an `OficinaRoom` (with hydrated `#tokens`) from a JSONL log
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
        try {
          append(filePath, evs[persistedCount])
        } catch (err) {
          // A write that failed partway leaves a torn last line; loading drops it so a retry can append.
          try { loadRoom(filePath, participants) } catch { /* keep the original error */ }
          throw err
        }
        persistedCount += 1
      }
      return persistedCount - from
    }
  }
}
