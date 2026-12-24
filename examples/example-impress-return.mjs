import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.request('Rui', 'media')
room.request('Bia', 'media')
const offer = room.grant()
const active = room.start(offer, { returnTo: 'Lia' })
room.yieldTurn(active)
console.log('janela aberta', 'turn', room.state.turn, 'pendingReturn', room.state.pendingReturn, 'fila', room.state.queue.map((r) => r.participant))

room.impress('Lia', 'ainda quero concluir')
console.log('depois da impressao', 'impressions', room.state.impressions, 'turn', room.state.turn, 'pendingReturn', room.state.pendingReturn, 'fila', room.state.queue.map((r) => r.participant))

const resolved = room.resolveReturn({ relevant: true, turn: active })
console.log('resolveReturn', resolved, 'repetido', room.resolveReturn({ relevant: true, turn: active }), 'pendingReturn', room.state.pendingReturn, 'fila', room.state.queue.map((r) => r.participant))

const bia = room.start(room.grant())
room.yieldTurn(bia)
console.log('livre', room.state.turn === null, 'grant final', room.grant(), 'impressoes finais', room.state.impressions)
console.log('eventos', room.events.length)
console.log(room.events.map((e) => `${e.seq}:${e.type}:${e.participant}:${e.returnTo ?? ''}`).join(' | '))
