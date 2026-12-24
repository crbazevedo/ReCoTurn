import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui'])
room.request('Rui', 'media')
const offer = room.grant()
const active = room.start(offer, { returnTo: 'Lia' })
room.yieldTurn(active)
console.log('janela aberta', 'turn', room.state.turn, 'pendingReturn', room.state.pendingReturn, 'fila', room.state.queue, 'eventos', room.events.length)

console.log('grant no vazio', room.grant(), 'pendingReturn', room.state.pendingReturn, 'turn', room.state.turn, 'eventos', room.events.length)

const resolved = room.resolveReturn({ relevant: true, turn: active })
console.log('resolveReturn', resolved, 'repetido', room.resolveReturn({ relevant: true, turn: active }), 'pendingReturn', room.state.pendingReturn)
console.log('grant final', room.grant(), 'turn', room.state.turn)
console.log('eventos', room.events.length)
console.log(room.events.map((e) => `${e.seq}:${e.type}:${e.participant}:${e.returnTo ?? ''}`).join(' | '))
