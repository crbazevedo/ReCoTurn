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

const withdrawn = room.withdraw(lia)
console.log('depois da retirada', withdrawn, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)
room.impress('Lia', 'tenho um dado novo')
console.log('depois da impressao', room.state.impressions.Lia, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)
const again = room.request('Lia', 'media')
console.log('depois do pedido', again.participant, again.id, again.version, again.urgency, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)
console.log('revise antigo', room.revise(lia, 'alta'), 'withdraw antigo', room.withdraw(lia), 'request repetido', room.request('Lia', 'media'))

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
