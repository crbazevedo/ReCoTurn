import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia', 'Caio'])
room.request('Rui', 'media')
const bia = room.request('Bia', 'media')
room.request('Caio', 'media')
console.log('fila inicial', room.state.queue.map((r) => r.participant))

const offer = room.grant()
const active = room.start(offer, { returnTo: 'Lia' })
room.yieldTurn(active)
console.log('janela aberta', 'turn', room.state.turn, 'pendingReturn', room.state.pendingReturn, 'fila', room.state.queue.map((r) => r.participant))

console.log('withdraw bia', room.withdraw(bia), 'pendingReturn', room.state.pendingReturn, 'turn', room.state.turn, 'fila', room.state.queue.map((r) => r.participant))
console.log('withdraw bia repetido', room.withdraw(bia), 'revise bia', room.revise(bia, 'alta'))

const resolved = room.resolveReturn({ relevant: true, turn: active })
console.log('resolveReturn', resolved, 'repetido', room.resolveReturn({ relevant: true, turn: active }), 'pendingReturn', room.state.pendingReturn, 'fila', room.state.queue.map((r) => r.participant))

const next = room.grant()
const turn = room.start(next)
console.log('fala', turn.participant, turn.id)
room.yieldTurn(turn)

console.log('livre', room.state.turn === null, 'grant vazio', room.grant(), 'fila final', room.state.queue.map((r) => r.participant))
console.log('eventos', room.events.length)
console.log(room.events.map((e) => `${e.seq}:${e.type}:${e.participant}:${e.id ?? ''}:${e.returnTo ?? ''}`).join(' | '))
