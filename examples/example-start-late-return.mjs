import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.request('Rui', 'media')
const offer = room.grant()
const active = room.start(offer, { returnTo: 'Lia' })
room.yieldTurn(active)
console.log('janela aberta', 'pendingReturn', room.state.pendingReturn, 'turn', room.state.turn, 'eventos', room.events.length)

console.log('start(offer, Bia)', room.start(offer, { returnTo: 'Bia' }), 'pendingReturn', room.state.pendingReturn, 'eventos', room.events.length)
console.log('start(active, Bia)', room.start(active, { returnTo: 'Bia' }), 'pendingReturn', room.state.pendingReturn, 'eventos', room.events.length)

console.log('resolveReturn', room.resolveReturn({ relevant: true, turn: active }), 'pendingReturn', room.state.pendingReturn, 'eventos', room.events.length)
console.log('apos resolver', room.start(offer, { returnTo: 'Bia' }), room.resolveReturn({ relevant: true, turn: active }), room.grant(), 'eventos', room.events.length)
console.log(room.events.map((e) => `${e.seq}:${e.type}:${e.participant}:${e.returnTo ?? ''}`).join(' | '))
