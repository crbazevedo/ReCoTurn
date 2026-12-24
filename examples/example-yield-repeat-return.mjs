import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui'])
room.request('Rui', 'media')
const offer = room.grant()
const active = room.start(offer, { returnTo: 'Lia' })
console.log('yield inicial', room.yieldTurn(active), 'pendingReturn', room.state.pendingReturn, 'eventos', room.events.length)

console.log('yield repetido (aberta)', room.yieldTurn(active), 'pendingReturn', room.state.pendingReturn, 'eventos', room.events.length)

console.log('resolveReturn', room.resolveReturn({ relevant: true, turn: active }), 'pendingReturn', room.state.pendingReturn, 'eventos', room.events.length)

console.log('yield repetido (consumida)', room.yieldTurn(active), 'pendingReturn', room.state.pendingReturn, 'eventos', room.events.length)
console.log('resolveReturn repetido', room.resolveReturn({ relevant: true, turn: active }), 'grant final', room.grant(), 'turn', room.state.turn)
console.log('eventos', room.events.length)
console.log(room.events.map((e) => `${e.seq}:${e.type}:${e.participant}:${e.returnTo ?? ''}`).join(' | '))
