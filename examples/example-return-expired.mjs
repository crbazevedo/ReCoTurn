import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.request('Rui', 'media')
const offer = room.grant()
const active = room.start(offer, { returnTo: 'Lia' })
room.yieldTurn(active)
console.log('janela aberta', 'pendingReturn', room.state.pendingReturn, 'grant vazio', room.grant(), 'eventos', room.events.length)

room.request('Bia', 'media')
const biaOffer = room.grant()
console.log('nova concessao', biaOffer.participant, 'pendingReturn', room.state.pendingReturn, 'eventos', room.events.length)
console.log('resolveReturn apos expirar', room.resolveReturn({ relevant: true, turn: active }))
console.log(room.events.map((e) => `${e.seq}:${e.type}:${e.participant}:${e.returnTo ?? ''}`).join(' | '))
