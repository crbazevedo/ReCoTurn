import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui', 'Bia'])
room.impress('Lia', 'discordo')
room.impress('Rui', 'faltam dados')
room.impress('Bia', 'posso esperar')
console.log('impressoes', room.state.impressions)
console.log('fila', room.state.queue.map((r) => r.participant))

room.request('Lia', 'media')
const rui = room.request('Rui', 'media')
room.request('Bia', 'media')
const offer = room.grant()
const active = room.start(offer)
console.log('fala', active.participant, active.phase, 'fila', room.state.queue.map((r) => r.participant))

console.log('withdraw rui', room.withdraw(rui), 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn === active)
room.impress('Rui', 'agora tenho dados')
console.log('depois da impressao', room.state.impressions.Rui, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn === active)
const again = room.request('Rui', 'media')
console.log('pedido novo', again.participant, again.id, again.version, 'fila', room.state.queue.map((r) => r.participant), 'vez', room.state.turn === active)
console.log('withdraw antigo', room.withdraw(rui), 'revise antigo', room.revise(rui, 'alta'), 'request repetido', room.request('Rui', 'media'))
console.log('grant durante a fala', room.grant())

room.yieldTurn(active)
console.log('depois da cessao', room.state.queue.map((r) => r.participant), 'vez', room.state.turn)

for (const expected of ['Bia', 'Rui']) {
  const next = room.grant()
  const turn = room.start(next)
  console.log('fala', turn.participant, 'impressao', room.state.impressions.Rui)
  if (turn.participant !== expected) throw new Error(`esperava ${expected}`)
  room.yieldTurn(turn)
}

console.log('livre', room.state.turn === null)
console.log('fila final', room.state.queue.map((r) => r.participant))
console.log('impressoes finais', room.state.impressions)
