import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Room } from '../src/room.mjs'
import { append, loadRoom } from '../src/store.mjs'
import { loadOficinaRoom } from '../src/oficina-adapter.mjs'

// Lia e Rui são agentes, Ana é pessoa.
const members = ['Lia', 'Ana', 'Rui']

// A réplica recebe cada evento por apply; confere() compara também com o replay inteiro.
function sala() {
  const room = new Room(members)
  const replica = new Room(members)
  room.subscribe((ev) => replica.apply(ev))
  const confere = () => {
    for (const copy of [replica, Room.fromEvents(members, room.events)]) {
      assert.deepEqual(copy.state, room.state)
      assert.deepEqual(copy.events, room.events)
    }
  }
  return { room, confere }
}

function falando(room, participant = 'Lia', options) {
  room.request(participant, 'media')
  return room.start(room.grant(), options)
}

function semEfeito(room, fn) {
  const { state, events } = room
  fn()
  assert.deepEqual(room.state, state)
  assert.deepEqual(room.events, events)
}

test('interromper vez ativa dá a palavra à pessoa em um só evento', () => {
  const { room, confere } = sala()
  const lia = falando(room)
  const before = room.events.length
  const ana = room.interrupt(lia, 'Ana')
  const expected = { participant: 'Ana', urgency: 'alta', id: 2, version: 1, phase: 'active', returnTo: 'Lia' }
  assert.deepEqual(ana, expected)
  assert.equal(room.state.turn, ana)
  assert.deepEqual(room.events.slice(before), [{ seq: 4, type: 'interrupted', ...expected, interrupted: 1 }])
  confere()
})

test('interromper vez ainda em granted invalida o start atrasado', () => {
  const { room, confere } = sala()
  room.request('Lia', 'media')
  const offer = room.grant()
  const ana = room.interrupt(offer, 'Ana')
  assert.equal(room.events.length, 3)
  assert.equal(ana.phase, 'active')
  assert.equal(ana.returnTo, 'Lia')
  semEfeito(room, () => assert.equal(room.start(offer), null))
  assert.equal(room.state.turn, ana)
  confere()
})

test('ficha interrompida não cede nem interrompe', () => {
  const { room, confere } = sala()
  const lia = falando(room)
  const ana = room.interrupt(lia, 'Ana')
  semEfeito(room, () => {
    assert.equal(room.yieldTurn(lia), false)
    assert.equal(room.interrupt(lia, 'Rui'), null)
  })
  assert.equal(room.state.turn, ana)
  confere()
})

test('fila e impressões não mudam, e o pedido antigo da pessoa segue válido', () => {
  for (const withdraw of [true, false]) {
    const { room, confere } = sala()
    const lia = falando(room)
    room.impress('Lia', 'preço')
    const rui = room.request('Rui', 'alta')
    const own = room.request('Ana', 'media')
    room.request('Lia', 'baixa', { topic: 'prazo' })
    const { queue, impressions } = room.state
    const ana = room.interrupt(lia, 'Ana')
    assert.deepEqual(room.state.queue, queue)
    assert.deepEqual(room.state.impressions, impressions)
    semEfeito(room, () => assert.equal(room.grant(), null))
    confere()

    room.yieldTurn(ana)
    if (withdraw) {
      assert.equal(room.withdraw(own), true)
    } else {
      assert.equal(room.grant().id, rui.id)
      room.yieldTurn(room.state.turn)
      assert.equal(room.grant().id, own.id)
    }
    confere()
  }
})

test('depois que a pessoa cede, o retorno é de quem foi interrompido', () => {
  for (const [relevant, expected] of [[true, 'Lia'], [false, null]]) {
    const { room, confere } = sala()
    room.yieldTurn(room.interrupt(falando(room), 'Ana'))
    assert.equal(room.state.pendingReturn, 'Lia')
    confere()
    assert.equal(room.resolveReturn({ relevant }), expected)
    assert.equal(room.state.pendingReturn, null)
    confere()
  }
})

test('interromper quem interrompeu guarda só o último retorno', () => {
  const { room, confere } = sala()
  const ana = room.interrupt(falando(room), 'Ana')
  const rui = room.interrupt(ana, 'Rui')
  assert.equal(rui.returnTo, 'Ana')
  room.yieldTurn(rui)
  assert.equal(room.state.pendingReturn, 'Ana')
  confere()

  const outra = sala()
  const lia = falando(outra.room, 'Lia', { returnTo: 'Ana' })
  outra.room.yieldTurn(outra.room.interrupt(lia, 'Ana'))
  assert.equal(outra.room.state.pendingReturn, 'Lia')
  outra.confere()
})

test('interrupção recusada não muda estado nem log', () => {
  const { room, confere } = sala()
  const devolveNull = (turn) => semEfeito(room, () => {
    for (const by of ['Ana', 'Zé', undefined]) assert.equal(room.interrupt(turn, by), null)
  })
  devolveNull(null)
  devolveNull(undefined)
  const old = falando(room)
  room.yieldTurn(old)
  devolveNull(old)
  const lia = falando(room)
  for (const turn of [null, undefined, old]) devolveNull(turn)
  semEfeito(room, () => {
    for (const by of ['Zé', undefined, 'Lia']) assert.throws(() => room.interrupt(lia, by), RangeError)
  })
  assert.equal(room.interrupt(lia, 'Ana').id, 3)
  confere()
})

test('apply recusa interrupted adulterado sem mudar estado nem log', () => {
  const { room } = sala()
  room.interrupt(falando(room), 'Ana')
  const good = room.events.at(-1)
  const copy = Room.fromEvents(members, room.events.slice(0, -1))
  const bad = {
    seq: 9, type: 'outro', participant: 'Lia', urgency: 'media', id: 3, version: 2,
    phase: 'granted', returnTo: 'Rui', interrupted: 2
  }
  assert.deepEqual(Object.keys(bad).sort(), Object.keys(good).sort())
  const tampered = [{ ...good, topic: 'preço' }, { ...good, participant: 'Zé' }]
  for (const [field, value] of Object.entries(bad)) {
    const missing = { ...good }
    delete missing[field]
    tampered.push({ ...good, [field]: value }, missing)
  }
  for (const ev of tampered) semEfeito(copy, () => assert.throws(() => copy.apply(ev), RangeError))

  const livre = new Room(members)
  semEfeito(livre, () => assert.throws(() => livre.apply({ ...good, seq: 1, id: 1 }), RangeError))

  assert.deepEqual(copy.apply(good), good)
  assert.deepEqual(copy.state, room.state)
})

test('ouvinte de interrupted já vê a nova vez', () => {
  const { room } = sala()
  const lia = falando(room)
  const seen = []
  room.subscribe((ev) => seen.push([ev.type, room.state.turn]))
  const ana = room.interrupt(lia, 'Ana')
  assert.deepEqual(seen, [['interrupted', ana]])
})

test('trace da spec sobrevive a append, loadRoom e loadOficinaRoom', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-interrupt-'))
  const file = join(dir, 'room.jsonl')
  try {
    const { room, confere } = sala()
    room.subscribe((ev) => append(file, ev))
    const reabre = () => {
      for (const copy of [loadRoom(file, members), loadOficinaRoom(members, file)]) {
        assert.deepEqual(copy.state, room.state)
        assert.deepEqual(copy.events, room.events)
      }
    }
    const lia = falando(room)
    room.request('Rui', 'media')
    const ana = room.interrupt(lia, 'Ana')
    assert.equal(room.yieldTurn(lia), false)
    reabre()
    room.yieldTurn(ana)
    room.resolveReturn({ relevant: false })
    assert.equal(room.grant().participant, 'Rui')
    reabre()
    confere()
    assert.deepEqual(room.events.map((e) => e.type), [
      'requested', 'granted', 'started', 'requested', 'interrupted', 'yielded', 'returnResolved', 'granted'
    ])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
