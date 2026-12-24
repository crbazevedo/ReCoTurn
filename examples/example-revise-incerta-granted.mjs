import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.impress('Lia', 'discordo')
room.impress('Rui', 'faltam dados')
room.impress('Bia', 'posso esperar')
console.log('impressoes', room.state.impressions)
console.log('fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

room.request('Lia', 'media')
const rui = room.request('Rui', 'media')
room.request('Bia', 'media')
console.log('fila inicial', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

const offer = room.grant()
console.log('oferta', offer.participant, offer.phase, 'mesmo objeto', room.state.turn === offer, 'fila', room.state.queue.map((r) => r.participant), 'eventos', room.events.length)

const revised = room.revise(rui, 'incerta')
console.log('depois da revisao', revised.participant, revised.id, revised.version, revised.urgency, 'mesmo objeto', room.state.turn === offer, 'fase', room.state.turn.phase, 'fila', room.state.queue.map((r) => r.participant), 'eventos', room.events.length)
console.log('grant durante a oferta', room.grant())
console.log('revise v1', room.revise(rui, 'media'), 'withdraw v1', room.withdraw(rui))

const active = room.start(offer)
console.log('fala', active.participant, active.phase)
room.yieldTurn(active)

for (const name of ['Bia', 'Rui']) {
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
