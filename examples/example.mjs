import { Room } from '../src/room.mjs'

const room = new Room(['Lia', 'Rui'])
function show() {
  const { queue, turn } = room.state
  const { seq, type, participant, id, version, urgency } = room.events.at(-1)
  const holder = turn ? turn.participant + '/' + turn.phase : 'livre'
  console.log(seq, type, participant, '#' + id + ' v' + version, urgency,
    '| vez:', holder, '| fila:', queue.map(r => r.participant).join(', ') || '—')
}

room.request('Rui')
show()
const lia = room.request('Lia', 'baixa')
show()
room.revise(lia, 'alta')
show()
const offer = room.grant()
show()
// Lia reconsiderou. A aplicação cede sem iniciar a contribuição.
room.yieldTurn(offer)
show()
const next = room.grant()
show()
const active = room.start(next)
show()
room.yieldTurn(active)
show()
