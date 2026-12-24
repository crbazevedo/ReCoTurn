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
const offer = room.grant()
console.log('concedida', offer.participant, offer.phase, 'fila', room.state.queue.map((r) => r.participant))
console.log('pedido com a oferta', room.request('Lia'))
room.impress('Lia', 'agora concordo')
console.log('depois da impressao', room.state.impressions.Lia, 'vez', room.state.turn?.participant, room.state.turn?.phase)
room.yieldTurn(offer)
console.log('depois da cessao', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

const again = room.request('Lia', 'media')
console.log('pedido novo', again.participant, again.id, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)
console.log('start antigo', room.start(offer))
console.log('revise antigo', room.revise(lia, 'alta'))
console.log('withdraw antigo', room.withdraw(lia))
console.log('fila depois dos pedidos antigos', room.state.queue.map((r) => r.participant))

for (const expected of ['Rui', 'Bia', 'Lia']) {
  const next = room.grant()
  const turn = room.start(next)
  console.log('fala', turn.participant, 'impressao', room.state.impressions.Lia)
  if (turn.participant !== expected) throw new Error(`esperava ${expected}`)
  room.yieldTurn(turn)
}

console.log('livre', room.state.turn === null)
console.log('fila final', room.state.queue.map((r) => r.participant))
console.log('impressoes finais', room.state.impressions)
