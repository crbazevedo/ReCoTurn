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

const lowered = room.revise(lia, 'baixa')
console.log('depois da baixa', lowered.participant, lowered.id, lowered.version, lowered.urgency, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)
const restored = room.revise(lowered, 'media')
console.log('depois da restauracao', restored.participant, restored.id, restored.version, restored.urgency, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)
console.log('revise v1', room.revise(lia, 'alta'), 'withdraw v1', room.withdraw(lia), 'revise v2', room.revise(lowered, 'alta'), 'withdraw v2', room.withdraw(lowered))

for (const expected of ['Lia', 'Rui', 'Bia']) {
  const next = room.grant()
  const turn = room.start(next)
  console.log('fala', turn.participant, 'impressao', room.state.impressions.Lia)
  if (turn.participant !== expected) throw new Error(`esperava ${expected}`)
  room.yieldTurn(turn)
}

console.log('livre', room.state.turn === null)
console.log('fila final', room.state.queue.map((r) => r.participant))
console.log('impressoes finais', room.state.impressions)
