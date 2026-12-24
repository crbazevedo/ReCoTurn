import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia', 'Caio'])
room.request('Rui', 'media')
room.request('Bia', 'media')
const caio = room.request('Caio', 'media')
console.log('fila inicial', room.state.queue.map((r) => r.participant))

const offer = room.grant()
const active = room.start(offer, { returnTo: 'Lia' })
room.yieldTurn(active)
console.log('janela aberta', 'turn', room.state.turn, 'pendingReturn', room.state.pendingReturn, 'fila', room.state.queue.map((r) => r.participant))

const revised = room.revise(caio, 'alta')
console.log('depois da revisao', revised.participant, revised.id, revised.version, revised.urgency, 'pendingReturn', room.state.pendingReturn, 'fila', room.state.queue.map((r) => r.participant))
console.log('revise v1', room.revise(caio, 'baixa'), 'withdraw v1', room.withdraw(caio))

const resolved = room.resolveReturn({ relevant: true, turn: active })
console.log('resolveReturn', resolved, 'repetido', room.resolveReturn({ relevant: true, turn: active }), 'pendingReturn', room.state.pendingReturn, 'fila', room.state.queue.map((r) => r.participant))

for (const expected of ['Caio', 'Bia']) {
  const next = room.grant()
  const turn = room.start(next)
  console.log('fala', turn.participant, turn.urgency, turn.version, 'ok', turn.participant === expected)
  room.yieldTurn(turn)
}

console.log('livre', room.state.turn === null, 'pendingReturn', room.state.pendingReturn)
console.log('fila final', room.state.queue.map((r) => r.participant))
console.log('eventos', room.events.length)
console.log(room.events.map((e) => `${e.seq}:${e.type}:${e.participant}:${e.id ?? ''}:${e.urgency ?? ''}:${e.returnTo ?? ''}`).join(' | '))
