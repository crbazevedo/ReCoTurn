import { Room } from '../src/room.mjs'

const el = id => document.getElementById(id)
const names = ['Lia', 'Rui', 'Bia']
const labels = {
  requested: 'Pediu a vez', withdrawn: 'Retirou o pedido', granted: 'Recebeu a vez',
  started: 'Iniciou', yielded: 'Cedeu a vez', impressed: 'Imprimiu'
}
let room, pending

function render(message) {
  const { queue, turn, impressions } = room.state
  const next = queue[0]?.participant
  const reserved = turn?.phase === 'granted'
  el('holder').textContent = turn ? turn.participant + (reserved ? ' · vez concedida' : ' · em curso') : 'Sala livre'
  el('hint').textContent = message || (pending
    ? 'A contribuição de ' + pending.returnTo + ' ainda é relevante?'
    : turn?.returnTo ? 'Ao ceder, avalie o retorno de ' + turn.returnTo + '.'
    : turn
    ? reserved ? 'Inicie ou ceda sem começar.' : 'Ceda a vez para liberar a sala.'
    : next ? 'A sala pode conceder a vez a ' + next + '.' : 'Peça e conceda a vez para experimentar o retorno.')
  el('origin').hidden = !reserved
  el('decision').hidden = !pending
  el('grant').disabled = !!turn || !next
  el('start').disabled = !reserved
  el('yield').disabled = !turn
  el('queue').textContent = queue.map(r => r.participant).join(' → ') || 'Vazia'

  for (const row of el('people').children) {
    const name = row.dataset.name
    const position = queue.findIndex(r => r.participant === name)
    const holder = name === turn?.participant
    row.querySelector('em').textContent = holder ? (reserved ? 'Com a vez' : 'Em curso')
      : position < 0 ? 'Livre' : (position + 1) + 'º na fila'
    row.querySelector('small').textContent = impressions[name] || 'Sem impressão'
    const button = row.querySelector('button:not(.impress)')
    button.disabled = holder
    button.textContent = position < 0 ? 'Pedir a vez' : 'Retirar'
    button.onclick = () => {
      if (position < 0) room.request(name)
      else room.withdraw(queue[position])
      render()
    }
  }

  const events = room.events
  el('count').textContent = events.length
  const list = el('events')
  if (!events.length) list.replaceChildren()
  for (const event of events.slice(list.childElementCount)) {
    const item = document.createElement('li')
    const label = document.createElement('b')
    if (event.type === 'returnResolved') {
      label.textContent = event.returnTo + (event.relevant ? ' · Pode retomar' : ' · Sem retorno')
    } else if (event.type === 'returnExpired') {
      label.textContent = event.returnTo + ' · Retorno expirado (nova concessão)'
    } else if (event.type === 'yielded' && event.phase === 'granted') {
      label.textContent = event.participant + ' · Desistiu antes de iniciar'
    } else {
      label.textContent = event.participant + ' · ' + labels[event.type]
      if (event.returnTo && event.type === 'started') label.textContent += ' após ' + event.returnTo
      if (event.type === 'impressed') label.textContent += ' · ' + event.text
    }
    const detail = document.createElement('code')
    detail.textContent = event.type === 'impressed'
      ? event.type + ' · ' + event.participant
      : event.type + ' · pedido #' + event.id
    item.append(label, detail)
    list.append(item)
  }
  list.scrollTop = list.scrollHeight
}

function reset() {
  room = new Room(names)
  pending = null
  render()
}

for (const name of names) {
  const row = document.createElement('div')
  row.dataset.name = name
  row.innerHTML = '<i></i><b></b><em></em><small></small><input maxlength="280"><button type="button" class="impress">Imprimir</button><button></button>'
  row.querySelector('i').textContent = name[0]
  row.querySelector('b').textContent = name
  row.querySelector('button:not(.impress)').setAttribute('aria-describedby', name)
  row.querySelector('b').id = name
  row.querySelector('.impress').onclick = () => {
    try { room.impress(name, row.querySelector('input').value) }
    catch (err) { render(err.message); return }
    render()
  }
  el('people').append(row)
}
el('grant').onclick = () => {
  const offer = room.grant()
  if (!offer) return
  pending = null
  el('previous').replaceChildren(new Option('Sem retorno', ''))
  for (const name of names) {
    if (name !== offer.participant) el('previous').add(new Option(name, name))
  }
  render()
}
el('start').onclick = () => {
  room.start(room.state.turn, { returnTo: el('previous').value || undefined })
  render()
}
el('yield').onclick = () => {
  const turn = room.state.turn
  if (!room.yieldTurn(turn)) return
  pending = turn.returnTo ? turn : null
  render(turn.phase === 'granted' ? 'Desistência antes do início. Nenhum retorno reservado.' : undefined)
}
function resolve(relevant) {
  if (!pending) return
  const candidate = room.resolveReturn({ relevant, turn: pending })
  pending = null
  render(candidate ? candidate + ' pode retomar. A vez continua livre.' : 'Sem retorno. A vez continua livre.')
}
el('yes').onclick = () => resolve(true)
el('no').onclick = () => resolve(false)
el('reset').onclick = reset
reset()
