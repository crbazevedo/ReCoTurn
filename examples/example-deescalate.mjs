import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.impress('Lia', 'discordo')
room.impress('Rui', 'faltam dados')
room.impress('Bia', 'posso esperar')
console.log('impressoes', room.state.impressions)
console.log('fila', room.state.queue.map((r) => r.participant))

const lia = room.request('Lia', 'alta')
room.request('Rui', 'media')
room.request('Bia', 'media')
console.log('pedidos', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

room.impress('Lia', 'agora posso esperar')
console.log('depois da impressao', room.state.impressions.Lia, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)
const revised = room.revise(lia, 'baixa')
console.log('depois da revisao', revised.participant, revised.id, revised.version, revised.urgency, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)
console.log('revise antigo', room.revise(lia, 'alta'), 'withdraw antigo', room.withdraw(lia), 'request repetido', room.request('Lia', 'alta'))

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
