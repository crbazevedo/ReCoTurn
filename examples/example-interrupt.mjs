import { Room } from '../src/room.mjs'

// Lia é agente, Ana é pessoa, Rui espera na fila.
const room = new Room(['Lia', 'Ana', 'Rui'])
room.subscribe((ev) => {
  if (ev.type === 'interrupted') console.log('parar o áudio da vez', ev.interrupted)
})

room.request('Lia', 'media', { topic: 'preço' })
const lia = room.start(room.grant())
room.request('Rui', 'alta')

const ana = room.interrupt(lia, 'Ana')
console.log('com a palavra', room.state.turn.participant, 'fila', room.state.queue.map((r) => r.participant))
console.log('cessão atrasada de Lia', room.yieldTurn(lia), 'eventos', room.events.length)

room.yieldTurn(ana)
console.log('pendingReturn', room.state.pendingReturn, 'resolveReturn', room.resolveReturn({ relevant: false }))
console.log('próxima vez', room.grant().participant)
console.log(room.events.map((e) => `${e.seq}:${e.type}:${e.participant}:${e.returnTo ?? ''}`).join(' | '))
