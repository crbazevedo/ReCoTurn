import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.impress('Lia', 'discordo')
room.impress('Rui', 'faltam dados')
room.impress('Bia', 'posso esperar')
console.log('impressoes', room.state.impressions)
console.log('fila', room.state.queue.map((r) => r.participant))

const lia = room.request('Lia', 'media')
const rui = room.request('Rui', 'media')
room.request('Bia', 'media')
const offer = room.grant()
console.log('oferta', offer.participant, offer.phase, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn === offer)

room.impress('Rui', 'agora desisto')
const withdrawn = room.withdraw(rui)
console.log('depois da retirada', withdrawn, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn === offer, 'phase', room.state.turn.phase)
console.log('withdraw repetido', room.withdraw(rui), 'revise retirado', room.revise(rui, 'alta'))
console.log('grant durante a oferta', room.grant())
console.log('revise lia', room.revise(lia, 'alta'), 'withdraw lia', room.withdraw(lia))

const active = room.start(offer)
console.log('fala', active.participant, active.phase, active.id, active.version, active.urgency)
room.yieldTurn(active)
console.log('depois da cessao', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

const next = room.grant()
const turn = room.start(next)
console.log('fala', turn.participant, 'impressao', room.state.impressions.Rui)
if (turn.participant !== 'Bia') throw new Error('esperava Bia')
room.yieldTurn(turn)

console.log('livre', room.state.turn === null)
console.log('fila final', room.state.queue.map((r) => r.participant))
console.log('impressoes finais', room.state.impressions)
