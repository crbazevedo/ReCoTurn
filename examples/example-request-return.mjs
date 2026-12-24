import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.request('Rui', 'media')
room.request('Bia', 'media')
const offer = room.grant()
const active = room.start(offer, { returnTo: 'Lia' })
room.yieldTurn(active)
console.log('janela aberta', 'turn', room.state.turn, 'pendingReturn', room.state.pendingReturn, 'fila', room.state.queue.map((r) => r.participant))

const lia = room.request('Lia', 'media')
console.log('pedido lia', lia.id, lia.version, 'repetido', room.request('Lia', 'media'), 'pendingReturn', room.state.pendingReturn, 'fila', room.state.queue.map((r) => r.participant))

const resolved = room.resolveReturn({ relevant: true, turn: active })
console.log('resolveReturn', resolved, 'repetido', room.resolveReturn({ relevant: true, turn: active }), 'pendingReturn', room.state.pendingReturn, 'fila', room.state.queue.map((r) => r.participant))

for (const expected of ['Bia', 'Lia']) {
  const turn = room.start(room.grant())
  console.log('fala', turn.participant, turn.id, 'ok', turn.participant === expected)
  room.yieldTurn(turn)
}

console.log('livre', room.state.turn === null, 'grant final', room.grant())
console.log('eventos', room.events.length)
console.log(room.events.map((e) => `${e.seq}:${e.type}:${e.participant}:${e.id ?? ''}:${e.returnTo ?? ''}`).join(' | '))
