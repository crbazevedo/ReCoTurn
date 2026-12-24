import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.impress('Lia', 'discordo')
room.impress('Rui', 'faltam dados')
room.impress('Bia', 'posso esperar')
console.log('impressoes', room.state.impressions)
console.log('fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

room.request('Lia', 'media')
room.request('Rui', 'media')
room.request('Bia', 'media')
console.log('fila inicial', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

const offer = room.grant()
const active = room.start(offer)
console.log('fala', active.participant, 'fase', active.phase, 'fila', room.state.queue.map((r) => r.participant))
console.log('start active', room.start(active), 'mesmo objeto', room.state.turn === active, 'eventos', room.events.length, 'started Lia', room.events.filter((e) => e.type === 'started' && e.participant === 'Lia').length)
console.log('yield', room.yieldTurn(active))

for (const name of ['Rui', 'Bia']) {
  const next = room.grant()
  const turn = room.start(next)
  console.log('fala', turn.participant)
  room.yieldTurn(turn)
}

console.log('livre', room.state.turn === null)
console.log('fila final', room.state.queue.map((r) => r.participant))
console.log('impressoes finais', room.state.impressions)
console.log('eventos', room.events.length)
