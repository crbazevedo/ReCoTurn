import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.impress('Lia', 'discordo')
room.impress('Rui', 'faltam dados')
room.impress('Bia', 'posso esperar')
console.log('impressoes', room.state.impressions)
console.log('fila', room.state.queue.map((r) => r.participant))

room.request('Lia', 'media')
room.request('Rui', 'media')
room.request('Bia', 'media')
const offer = room.grant()
const active = room.start(offer)
console.log('fala', active.participant, active.phase, 'fila', room.state.queue.map((r) => r.participant))

room.impress('Lia', 'tenho mais um ponto')
console.log('depois da impressao', room.state.impressions.Lia, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn === active)
console.log('pedido durante a fala', room.request('Lia', 'media'))
console.log('grant durante a fala', room.grant())

room.yieldTurn(active)
console.log('depois da cessao', room.state.queue.map((r) => r.participant), 'vez', room.state.turn, 'pending', room.state.pendingReturn)
const again = room.request('Lia', 'media')
console.log('pedido novo', again.participant, again.id, again.version, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn === null)
console.log('request repetido', room.request('Lia', 'media'))

for (const expected of ['Rui', 'Bia', 'Lia']) {
  const next = room.grant()
  const turn = room.start(next)
  console.log('fala', turn.participant, 'impressao', room.state.impressions.Lia)
  if (turn.participant !== expected) throw new Error(`esperava ${expected}`)
  if (turn.participant === 'Lia') console.log('yield antigo', room.yieldTurn(active))
  room.yieldTurn(turn)
}

console.log('livre', room.state.turn === null)
console.log('fila final', room.state.queue.map((r) => r.participant))
console.log('impressoes finais', room.state.impressions)
