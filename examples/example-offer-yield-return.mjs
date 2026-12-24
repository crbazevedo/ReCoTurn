import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.request('Rui', 'media')
const ruiOffer = room.grant()
const active = room.start(ruiOffer, { returnTo: 'Lia' })
room.yieldTurn(active)
console.log('janela aberta', 'pendingReturn', room.state.pendingReturn, 'eventos', room.events.length)

room.request('Bia', 'media')
console.log('bia pediu', 'pendingReturn', room.state.pendingReturn, 'fila', room.state.queue.map((r) => r.participant), 'eventos', room.events.length)

const biaOffer = room.grant()
console.log('grant bia', biaOffer.participant, biaOffer.phase, 'pendingReturn', room.state.pendingReturn, 'eventos', room.events.length)

console.log('bia cedeu oferta', room.yieldTurn(biaOffer), 'turn', room.state.turn, 'pendingReturn', room.state.pendingReturn, 'eventos', room.events.length)

console.log('tentativas de recuperar', room.resolveReturn({ relevant: true, turn: active }), room.resolveReturn({ relevant: true }), room.grant(), 'eventos', room.events.length)
console.log(room.events.map((e) => `${e.seq}:${e.type}:${e.participant}:${e.phase ?? ''}:${e.returnTo ?? ''}`).join(' | '))
