import { Room } from '../src/room.mjs'

const original = new Room(['Lia', 'Rui', 'Bia'])
original.impress('Lia', 'discordo')
const rui = original.request('Rui', 'media')
original.revise(rui, 'alta')
const offer = original.grant()
const active = original.start(offer, { returnTo: 'Lia' })
original.yieldTurn(active)
original.request('Bia', 'media')

const snapshotEvents = original.events
const restored = Room.fromEvents(['Lia', 'Rui', 'Bia'], snapshotEvents)
console.log('estado identico', JSON.stringify(restored.state) === JSON.stringify(original.state))
console.log('eventos identicos', JSON.stringify(restored.events) === JSON.stringify(original.events))
console.log('pendingReturn restaurado', restored.state.pendingReturn)

const biaOffer = restored.grant()
console.log('apos grant bia', restored.events.slice(-2).map((e) => `${e.seq}:${e.type}:${e.participant}:${e.returnTo ?? ''}`).join(' | '))
console.log('novo pedido apos restore id', restored.request('Lia', 'baixa').id, '(sem colisao)')
