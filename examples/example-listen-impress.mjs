import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.impress('Bia', 'posso esperar')
console.log('impressoes', room.state.impressions)
console.log('fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

room.request('Lia', 'media')
room.request('Rui', 'media')
console.log('fila inicial', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

const offerLia = room.grant()
const activeLia = room.start(offerLia)
console.log('fala', activeLia.participant, 'impressao', room.state.impressions.Bia)
room.impress('Bia', 'ainda espero')
console.log('depois da impressao', room.state.impressions.Bia, 'mesmo objeto', room.state.turn === activeLia, 'fila', room.state.queue.map((r) => r.participant))
room.yieldTurn(activeLia)

const offerRui = room.grant()
const activeRui = room.start(offerRui)
console.log('fala', activeRui.participant, 'impressao', room.state.impressions.Bia)
room.impress('Bia', 'agora discordo')
console.log('depois da impressao', room.state.impressions.Bia, 'mesmo objeto', room.state.turn === activeRui, 'fila', room.state.queue.map((r) => r.participant))
room.yieldTurn(activeRui)

console.log('livre', room.state.turn === null)
console.log('fila final', room.state.queue.map((r) => r.participant))
console.log('impressoes finais', room.state.impressions)
console.log('bia pediu', room.events.some((e) => e.participant === 'Bia' && e.type === 'requested'))
console.log('bia concedida', room.events.some((e) => e.participant === 'Bia' && e.type === 'granted'))
console.log('bia comecou', room.events.some((e) => e.participant === 'Bia' && e.type === 'started'))
