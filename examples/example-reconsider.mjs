import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.impress('Lia', 'discordo')
room.impress('Rui', 'faltam dados')
room.impress('Bia', 'posso esperar')
console.log('impressoes', room.state.impressions)
console.log('fila', room.state.queue.map((r) => r.participant))

room.request('Lia', 'alta')
room.request('Rui', 'media')
room.request('Bia', 'baixa')
const offer = room.grant()
console.log('concedida', offer.participant, offer.phase, 'fila', room.state.queue.map((r) => r.participant))
room.impress('Lia', 'agora concordo')
console.log('depois da impressao', room.state.impressions.Lia, 'vez', room.state.turn?.participant, room.state.turn?.phase)
room.yieldTurn(offer)
console.log('depois da cessao', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)
console.log('start antigo', room.start(offer))

const next = room.grant()
const turn = room.start(next)
console.log('fala', turn.participant, 'impressao', room.state.impressions.Lia)
room.yieldTurn(turn)

console.log('livre', room.state.turn === null)
console.log('impressoes finais', room.state.impressions)
