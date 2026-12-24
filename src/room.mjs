// Uma sala local. A aplicação escolhe quando encerrar a coleta e conceder.
const priorities = ['alta', 'media', 'incerta', 'baixa']

function checkPriority(value) {
  if (!priorities.includes(value)) throw new RangeError('Urgência inválida')
}

function optionsOf(value) {
  if (value == null) return {}
  if (typeof value !== 'object' || Array.isArray(value))
    throw new TypeError('Use um objeto de opções')
  return value
}

function checkTopic(topic) {
  if (topic === undefined) return undefined
  if (typeof topic !== 'string' || !topic.trim() || topic !== topic.trim())
    throw new TypeError('Tópico inválido')
  if (topic.length > 120) throw new RangeError('Tópico longo')
  return topic
}

function pendingKey(participant, topic) {
  return topic === undefined ? `${participant}\0` : `${participant}\0${topic}`
}

// Queue order: urgency, then age. Ids are unique, so no two pending requests tie.
function compare(a, b) {
  return priorities.indexOf(a.urgency) - priorities.indexOf(b.urgency) || a.id - b.id
}

function heapPush(heap, item) {
  let i = heap.push(item) - 1
  for (let up = (i - 1) >> 1; i > 0 && compare(item, heap[up]) < 0; up = (i - 1) >> 1) {
    heap[i] = heap[up]
    i = up
  }
  heap[i] = item
}

function heapPop(heap) {
  const item = heap.pop()
  if (!heap.length) return
  let i = 0
  for (let child = 1; child < heap.length; child = 2 * i + 1) {
    if (child + 1 < heap.length && compare(heap[child + 1], heap[child]) < 0) child++
    if (compare(item, heap[child]) <= 0) break
    heap[i] = heap[child]
    i = child
  }
  heap[i] = item
}

// A listener error goes to its onError; without one, or if onError throws, it becomes a process warning.
// Never thrown to the caller: the room has already changed and other listeners still have to run.
function report(error, ev, onError) {
  try {
    if (!onError) throw error
    const res = onError(error, ev)
    if (res && typeof res.then === 'function') res.then(undefined, (err) => report(err, ev))
  } catch (err) {
    let detail = 'the error cannot be shown as text'
    try { detail = String(err?.message ?? err) } catch { /* keep the default */ }
    const text = `A room listener failed at event ${ev.seq}: ${detail}`
    if (globalThis.process?.emitWarning) process.emitWarning(text, 'ReCoTurnListenerError')
    else console.warn(text)
  }
}

export class Room {
  #members = new Set()
  #pending = new Map()
  // Heap over #pending. Revised, withdrawn and granted entries stay behind until they surface or are compacted.
  #heap = []
  #turn = null
  #returnTurn = null
  #events = []
  #nextId = 1
  #impressions = new Map()
  #listeners = new Map()
  #outbox = []
  #flushing = false

  constructor(participants) {
    if (!Array.isArray(participants)) throw new TypeError("Use uma lista de participantes")
    if (participants.length === 0) throw new TypeError('Use uma lista de participantes')
    for (const name of participants) {
      if (typeof name !== 'string' || !name.trim() || name !== name.trim() || this.#members.has(name))
        throw new TypeError('Participante vazio ou repetido')
      this.#members.add(name)
    }
  }

  static fromEvents(participants, events) {
    if (!Array.isArray(events)) throw new TypeError('Use uma lista de eventos')
    const room = new Room(participants)
    for (const ev of events) room.apply(ev)
    return room
  }

  /**
   * Strict, atomic single-event application for live replication and log replay.
   * Validates invariants completely before mutating state; throws without partial mutation.
   */
  apply(ev) {
    if (!ev || typeof ev !== 'object') throw new TypeError('Evento inválido')
    if (ev.seq !== this.#events.length + 1)
      throw new RangeError(`Sequência inválida: esperado ${this.#events.length + 1}, recebido ${ev.seq}`)
    if (!this.#members.has(ev.participant)) throw new RangeError('Participante desconhecido no log')
    switch (ev.type) {
      case 'impressed': {
        const idx = this.#events.length
        this.impress(ev.participant, ev.text)
        return this.#events[idx]
      }
      case 'requested': {
        checkPriority(ev.urgency)
        const topic = checkTopic(ev.topic)
        if (!Number.isSafeInteger(ev.id) || ev.id !== this.#nextId) throw new RangeError('ID inválido no log')
        if (ev.version !== undefined && ev.version !== 1) throw new RangeError('Versão inicial inválida no log')
        const key = pendingKey(ev.participant, topic)
        if ((this.#turn?.participant === ev.participant && this.#turn?.topic === topic) || this.#pending.has(key))
          throw new RangeError('Pedido duplicado no log')
        const base = { participant: ev.participant, urgency: ev.urgency, id: ev.id, version: 1 }
        if (topic !== undefined) base.topic = topic
        const req = Object.freeze(base)
        this.#nextId = ev.id + 1
        this.#enqueue(key, req)
        const rec = this.#record('requested', req)
        this.#flush()
        return rec
      }
      case 'revised': {
        const topic = checkTopic(ev.topic)
        const cur = this.#pending.get(pendingKey(ev.participant, topic))
        if (!cur || cur.id !== ev.id) throw new RangeError('Revisão inválida no log')
        if (ev.version !== undefined && ev.version !== cur.version + 1) throw new RangeError('Versão de revisão inválida no log')
        const idx = this.#events.length
        this.revise(cur, ev.urgency)
        return this.#events[idx]
      }
      case 'withdrawn': {
        const topic = checkTopic(ev.topic)
        const cur = this.#pending.get(pendingKey(ev.participant, topic))
        if (!cur || cur.id !== ev.id) throw new RangeError('Retirada inválida no log')
        if (ev.version !== undefined && ev.version !== cur.version) throw new RangeError('Versão de retirada inválida no log')
        const idx = this.#events.length
        this.withdraw(cur)
        return this.#events[idx]
      }
      case 'returnExpired': {
        if (!this.#returnTurn || this.#returnTurn.id !== ev.id || this.#returnTurn.participant !== ev.participant)
          throw new RangeError('Expiração inválida no log')
        if (ev.version !== undefined && ev.version !== this.#returnTurn.version)
          throw new RangeError('Versão divergente na expiração')
        if (this.#pending.size === 0)
          throw new RangeError('returnExpired sem fila pendente')
        if (ev.returnTo !== undefined && ev.returnTo !== this.#returnTurn.returnTo)
          throw new RangeError('returnTo divergente na expiração')
        const rec = this.#record('returnExpired', this.#returnTurn)
        this.#returnTurn = null
        this.#flush()
        return rec
      }
      case 'granted': {
        if (this.#turn) throw new RangeError('Turno já ocupado no log')
        if (this.#returnTurn) throw new RangeError('Retorno pendente não expirado antes de granted')
        const head = this.#head()
        if (!head || head.participant !== ev.participant || head.id !== ev.id || (ev.topic !== undefined && head.topic !== ev.topic))
          throw new RangeError('Concessão fora de ordem no log')
        if (ev.version !== undefined && ev.version !== head.version) throw new RangeError('Versão divergente em granted')
        this.#pending.delete(pendingKey(head.participant, head.topic))
        this.#turn = Object.freeze({ ...head, phase: 'granted' })
        const rec = this.#record('granted', this.#turn)
        this.#flush()
        return rec
      }
      case 'started': {
        if (!this.#turn || this.#turn.id !== ev.id || this.#turn.participant !== ev.participant || this.#turn.phase !== 'granted')
          throw new RangeError('Início inválido no log')
        if (ev.version !== undefined && ev.version !== this.#turn.version)
          throw new RangeError('Versão divergente em started')
        const idx = this.#events.length
        this.start(this.#turn, ev.returnTo !== undefined ? { returnTo: ev.returnTo } : undefined)
        return this.#events[idx]
      }
      case 'interrupted': {
        if (!this.#turn || this.#turn.id !== ev.interrupted || this.#turn.participant !== ev.returnTo)
          throw new RangeError('Interrupção inválida no log')
        if (ev.id !== this.#nextId) throw new RangeError('ID inválido no log')
        if (ev.version !== 1 || ev.urgency !== 'alta' || ev.phase !== 'active' || ev.topic !== undefined)
          throw new RangeError('Vez divergente em interrupted')
        const idx = this.#events.length
        this.interrupt(this.#turn, ev.participant)
        return this.#events[idx]
      }
      case 'yielded': {
        if (!this.#turn || this.#turn.id !== ev.id || this.#turn.participant !== ev.participant)
          throw new RangeError('Cessão inválida no log')
        if (ev.version !== undefined && ev.version !== this.#turn.version)
          throw new RangeError('Versão divergente em yielded')
        const idx = this.#events.length
        this.yieldTurn(this.#turn)
        return this.#events[idx]
      }
      case 'returnResolved': {
        if (!this.#returnTurn || this.#returnTurn.id !== ev.id || this.#returnTurn.participant !== ev.participant)
          throw new RangeError('Resolução de retorno inválida no log')
        if (ev.version !== undefined && ev.version !== this.#returnTurn.version)
          throw new RangeError('Versão divergente em returnResolved')
        if (typeof ev.relevant !== 'boolean') throw new TypeError('relevant deve ser booleano no log')
        const idx = this.#events.length
        this.resolveReturn({ relevant: ev.relevant, turn: this.#returnTurn })
        return this.#events[idx]
      }
      default:
        throw new RangeError(`Tipo de evento desconhecido: ${ev.type}`)
    }
  }

  #record(type, request) {
    const ev = Object.freeze({ seq: this.#events.length + 1, type, ...request })
    this.#events.push(ev)
    this.#outbox.push(ev)
    return ev
  }

  #enqueue(key, request) {
    this.#pending.set(key, request)
    // A sorted array is a valid heap; rebuilding bounds what revise and withdraw leave behind.
    if (this.#heap.length > 2 * this.#pending.size + 32) this.#heap = [...this.#pending.values()].sort(compare)
    else heapPush(this.#heap, request)
  }

  #head() {
    const heap = this.#heap
    while (heap.length && this.#pending.get(pendingKey(heap[0].participant, heap[0].topic)) !== heap[0]) heapPop(heap)
    return heap[0]
  }

  #deliver(entry, ev) {
    if (this.#listeners.get(entry.fn) !== entry) return
    if (ev.seq <= entry.lastSeq) return
    entry.lastSeq = ev.seq
    try {
      const res = entry.fn(ev)
      if (res && typeof res.then === 'function') res.then(undefined, (err) => report(err, ev, entry.onError))
    } catch (err) {
      report(err, ev, entry.onError)
    }
  }

  #flush() {
    if (this.#flushing) return
    this.#flushing = true
    try {
      while (this.#outbox.length) {
        const ev = this.#outbox.shift()
        for (const entry of [...this.#listeners.values()]) {
          this.#deliver(entry, ev)
        }
      }
    } finally {
      this.#flushing = false
    }
  }

  subscribe(listener, options) {
    if (typeof listener !== 'function') throw new TypeError('Use uma função listener')
    const { fromSeq, onError } = optionsOf(options)
    if (onError !== undefined && typeof onError !== 'function') throw new TypeError('Use uma função onError')
    if (fromSeq !== undefined && (!Number.isSafeInteger(fromSeq) || fromSeq < 1))
      throw new RangeError('fromSeq inválido')
    const entry = {
      fn: listener,
      onError,
      lastSeq: fromSeq !== undefined ? fromSeq - 1 : this.#events.length
    }
    this.#listeners.set(listener, entry)
    if (fromSeq !== undefined) {
      const ownsFlush = !this.#flushing
      if (ownsFlush) this.#flushing = true
      try {
        while (this.#listeners.get(listener) === entry && entry.lastSeq < this.#events.length) {
          this.#deliver(entry, this.#events[entry.lastSeq])
        }
      } finally {
        if (ownsFlush) this.#flushing = false
      }
      if (ownsFlush && this.#outbox.length) this.#flush()
    }
    return () => {
      if (this.#listeners.get(listener) === entry) this.#listeners.delete(listener)
    }
  }

  get events() { return this.#events.slice() }

  get state() {
    const queue = [...this.#pending.values()].sort(compare)
    return {
      participants: [...this.#members],
      queue,
      turn: this.#turn,
      pendingReturn: this.#returnTurn ? this.#returnTurn.returnTo : null,
      impressions: Object.freeze(Object.fromEntries(this.#impressions))
    }
  }

  impress(participant, text) {
    if (!this.#members.has(participant)) throw new RangeError('Participante desconhecido')
    if (typeof text !== 'string') throw new TypeError('Use um texto')
    const value = text.trim()
    if (!value) throw new RangeError('Impressão vazia')
    if (value.length > 280) throw new RangeError('Impressão longa')
    this.#impressions.set(participant, value)
    const record = Object.freeze({ participant, text: value })
    this.#record('impressed', record)
    this.#flush()
    return record
  }

  request(participant, urgency = 'media', options) {
    if (!this.#members.has(participant)) throw new RangeError('Participante desconhecido')
    checkPriority(urgency)
    const { topic: rawTopic } = optionsOf(options)
    const topic = checkTopic(rawTopic)
    const key = pendingKey(participant, topic)
    if ((this.#turn?.participant === participant && this.#turn?.topic === topic) || this.#pending.has(key)) return null
    const base = { participant, urgency, id: this.#nextId++, version: 1 }
    if (topic !== undefined) base.topic = topic
    const request = Object.freeze(base)
    this.#enqueue(key, request)
    this.#record('requested', request)
    this.#flush()
    return request
  }

  revise(request, urgency) {
    if (!request) return null
    const key = pendingKey(request.participant, request.topic)
    if (this.#pending.get(key) !== request) return null
    checkPriority(urgency)
    const next = Object.freeze({ ...request, urgency, version: request.version + 1 })
    this.#enqueue(key, next)
    this.#record('revised', next)
    this.#flush()
    return next
  }

  withdraw(request) {
    if (!request) return false
    const key = pendingKey(request.participant, request.topic)
    if (this.#pending.get(key) !== request) return false
    this.#pending.delete(key)
    this.#record('withdrawn', request)
    this.#flush()
    return true
  }

  grant() {
    if (this.#turn) return null
    const request = this.#head()
    if (!request) return null
    // Uma nova concessão explícita encerra a janela da intervenção anterior.
    if (this.#returnTurn) {
      this.#record('returnExpired', this.#returnTurn)
      this.#returnTurn = null
    }
    this.#pending.delete(pendingKey(request.participant, request.topic))
    const offer = Object.freeze({ ...request, phase: 'granted' })
    this.#turn = offer
    this.#record('granted', offer)
    this.#flush()
    return offer
  }

  start(grant, options) {
    if (!grant || this.#turn !== grant || grant.phase !== 'granted') return null
    const { returnTo } = optionsOf(options)
    const active = { ...grant, phase: 'active' }
    if (returnTo !== undefined) {
      if (!this.#members.has(returnTo) || returnTo === grant.participant)
        throw new RangeError('O titular anterior deve ser outro participante da sala')
      active.returnTo = returnTo
    }
    const frozen = Object.freeze(active)
    this.#turn = frozen
    this.#record('started', frozen)
    this.#flush()
    return frozen
  }

  interrupt(turn, by) {
    if (!turn || this.#turn !== turn) return null
    if (!this.#members.has(by) || by === turn.participant)
      throw new RangeError('Quem interrompe deve ser outro participante da sala')
    // A vez passa direto, sem momento livre; a urgência só cumpre o tipo, não passa pela fila.
    const active = Object.freeze({
      participant: by, urgency: 'alta', id: this.#nextId++, version: 1, phase: 'active', returnTo: turn.participant
    })
    this.#turn = active
    this.#record('interrupted', { ...active, interrupted: turn.id })
    this.#flush()
    return active
  }

  yieldTurn(turn) {
    if (!turn || this.#turn !== turn) return false
    if (turn.phase === 'active' && turn.returnTo !== undefined) this.#returnTurn = turn
    this.#turn = null
    this.#record('yielded', turn)
    this.#flush()
    return true
  }

  resolveReturn(input) {
    const { relevant, turn = this.#returnTurn } = optionsOf(input)
    if (!turn || turn !== this.#returnTurn) return null
    if (typeof relevant !== 'boolean') throw new TypeError('Informe relevant como booleano')
    this.#returnTurn = null
    this.#record('returnResolved', { ...turn, relevant })
    this.#flush()
    return relevant ? turn.returnTo : null
  }
}
