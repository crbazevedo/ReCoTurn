import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.impress('Lia', 'discordo')
room.impress('Rui', 'faltam dados')
room.impress('Bia', 'posso esperar')
console.log('impressoes', room.state.impressions)
console.log('fila', room.state.queue.map((r) => r.participant))

const lia = room.request('Lia', 'baixa')
room.request('Rui', 'media')
room.request('Bia', 'baixa')
room.impress('Lia', 'agora concordo')
console.log('antes da revisao', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)
room.revise(lia, 'alta')
console.log('depois da revisao', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

const offer = room.grant()
const turn = room.start(offer)
console.log('fala', turn.participant, 'impressao', room.state.impressions[turn.participant])
room.yieldTurn(turn)

console.log('livre', room.state.turn === null)
console.log('impressoes finais', room.state.impressions)
