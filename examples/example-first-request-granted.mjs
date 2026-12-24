import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.impress('Lia', 'discordo')
room.impress('Rui', 'faltam dados')
room.impress('Bia', 'posso esperar')
console.log('impressoes', room.state.impressions)
console.log('fila', room.state.queue.map((r) => r.participant))

const lia = room.request('Lia', 'media')
room.request('Rui', 'media')
const offer = room.grant()
console.log('oferta', offer.participant, offer.phase, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn === offer)

room.impress('Bia', 'agora quero falar')
console.log('depois da impressao', room.state.impressions.Bia, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn === offer)
const bia = room.request('Bia', 'alta')
console.log('depois do pedido', bia.participant, bia.id, bia.version, bia.urgency, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn === offer, 'phase', room.state.turn.phase)
console.log('request repetido', room.request('Bia', 'media'), 'request lia', room.request('Lia', 'media'))
console.log('grant durante a oferta', room.grant())
console.log('revise lia', room.revise(lia, 'alta'), 'withdraw lia', room.withdraw(lia))

const active = room.start(offer)
console.log('fala', active.participant, active.phase, active.id, active.version, active.urgency)
room.yieldTurn(active)
console.log('depois da cessao', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

for (const expected of ['Bia', 'Rui']) {
  const next = room.grant()
  const turn = room.start(next)
  console.log('fala', turn.participant, 'impressao', room.state.impressions.Bia)
  if (turn.participant !== expected) throw new Error(`esperava ${expected}`)
  room.yieldTurn(turn)
}

console.log('livre', room.state.turn === null)
console.log('fila final', room.state.queue.map((r) => r.participant))
console.log('impressoes finais', room.state.impressions)
