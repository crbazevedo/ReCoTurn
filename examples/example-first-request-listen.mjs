import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.impress('Lia', 'discordo')
room.impress('Rui', 'faltam dados')
room.impress('Bia', 'posso esperar')
console.log('impressoes', room.state.impressions)
console.log('fila', room.state.queue.map((r) => r.participant))

room.request('Lia', 'media')
room.request('Rui', 'media')
const offer = room.grant()
const active = room.start(offer)
console.log('fala', active.participant, active.phase, 'fila', room.state.queue.map((r) => r.participant))

room.impress('Bia', 'agora quero falar')
console.log('depois da impressao', room.state.impressions.Bia, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn === active)
const bia = room.request('Bia', 'media')
console.log('primeiro pedido', bia.participant, bia.id, bia.version, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn === active)
console.log('request repetido', room.request('Bia', 'media'))
console.log('grant durante a fala', room.grant())

room.yieldTurn(active)
console.log('depois da cessao', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

for (const expected of ['Rui', 'Bia']) {
  const next = room.grant()
  const turn = room.start(next)
  console.log('fala', turn.participant, 'impressao', room.state.impressions.Bia)
  if (turn.participant !== expected) throw new Error(`esperava ${expected}`)
  room.yieldTurn(turn)
}

console.log('livre', room.state.turn === null)
console.log('fila final', room.state.queue.map((r) => r.participant))
console.log('impressoes finais', room.state.impressions)
