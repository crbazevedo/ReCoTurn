import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.impress('Lia', 'discordo')
room.impress('Rui', 'faltam dados')
room.impress('Bia', 'posso esperar')
console.log('impressoes', room.state.impressions)
console.log('fila', room.state.queue.map((r) => r.participant))

const lia = room.request('Lia', 'media')
room.request('Rui', 'media')
room.request('Bia', 'media')
console.log('fila inicial', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

const offer = room.grant()
console.log('oferta', offer.participant, offer.phase, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn?.phase)
room.impress('Lia', 'ainda quero falar')
console.log('depois da impressao', room.state.impressions.Lia, 'mesmo objeto', room.state.turn === offer, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn?.phase)
console.log('grant durante a oferta', room.grant(), 'request', room.request('Lia', 'media'), 'revise', room.revise(lia, 'alta'), 'withdraw', room.withdraw(lia))
const active = room.start(offer)
console.log('start', active.participant, active.phase, active.id, active.version, active.urgency)
console.log('yield oferta', room.yieldTurn(offer), 'start antigo', room.start(offer))
console.log('fala', active.participant, 'impressao', room.state.impressions.Lia)
room.yieldTurn(active)

for (const expected of ['Rui', 'Bia']) {
  const next = room.grant()
  const turn = room.start(next)
  console.log('fala', turn.participant, 'impressao', room.state.impressions.Lia)
  if (turn.participant !== expected) throw new Error(`esperava ${expected}`)
  room.yieldTurn(turn)
}

console.log('livre', room.state.turn === null)
console.log('fila final', room.state.queue.map((r) => r.participant))
console.log('impressoes finais', room.state.impressions)
