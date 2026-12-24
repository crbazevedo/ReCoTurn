import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.impress('Lia', 'discordo')
room.impress('Rui', 'faltam dados')
room.impress('Bia', 'posso esperar')
console.log('impressoes', room.state.impressions)
console.log('fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

room.request('Lia', 'media')
const rui = room.request('Rui', 'incerta')
room.request('Bia', 'media')
console.log('fila inicial', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

const revised = room.revise(rui, 'media')
console.log('depois da revisao', revised.participant, revised.id, revised.version, revised.urgency, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn, 'eventos', room.events.length)
console.log('revise v1', room.revise(rui, 'alta'), 'withdraw v1', room.withdraw(rui))

for (const name of ['Lia', 'Rui', 'Bia']) {
  const next = room.grant()
  const turn = room.start(next)
  console.log('fala', turn.participant, turn.urgency, turn.version)
  room.yieldTurn(turn)
}

console.log('livre', room.state.turn === null)
console.log('fila final', room.state.queue.map((r) => r.participant))
console.log('impressoes finais', room.state.impressions)
console.log('eventos', room.events.length)
console.log(room.events.map((e) => `${e.seq}:${e.type}:${e.participant}:${e.id ?? ''}:${e.urgency ?? ''}:${e.phase ?? ''}`).join(' | '))
