// Retorno opcional já documentado. Não concede a vez nem reordena a fila.
import { Room } from '../src/room.mjs'

const room = new Room(['Produto', 'Qualidade', 'Engenharia'])
room.request('Qualidade')
room.request('Engenharia')
const offer = room.grant()
const turn = room.start(offer, { returnTo: 'Produto' })
room.yieldTurn(turn)

const filaAntes = room.state.queue.map(r => r.participant)
const candidato = room.resolveReturn({ relevant: true, turn })
const repeticao = room.resolveReturn({ relevant: true, turn })
const filaDepois = room.state.queue.map(r => r.participant)

console.log(candidato)
console.log(repeticao)
console.log('vez:', room.state.turn)
console.log('fila:', filaDepois.join(', ') || '—')
console.log('concessao automatica:', room.state.turn !== null)
console.log('fila reordenada:', filaAntes.join() !== filaDepois.join())
