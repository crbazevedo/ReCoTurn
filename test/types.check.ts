// Checked by tsc in CI and also run by `node --test`. It imports the package name
// because '../src/room.mjs' would resolve to the JavaScript, not to the .d.ts.
import { Room } from 'recoturn-local'
import type { ActiveTurn, GrantedTurn, RoomEvent, RoomRequest, Urgency } from 'recoturn-local'
import { OficinaRoom, loadOficinaRoom, openOficinaRoom } from 'recoturn-local/oficina'
import { append, loadRoom } from 'recoturn-local/store'
import { gate } from 'recoturn-local/gate'
import type { GateAction, GateDecision } from 'recoturn-local/gate'

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false

// exact<T>()(value) compiles only when value is declared as exactly T; any fails.
function exact<T>() {
  return <U>(value: U, ..._error: Equal<T, U> extends true ? [] : ['type differs']): NonNullable<U> => {
    if (value == null) throw new Error('unexpected null')
    return value
  }
}

const members = ['Lia', 'Rui']
const room = new Room(members)
const off = room.subscribe((ev) => { exact<string>()(ev.participant) }, { fromSeq: 1 })
const impression = room.impress('Lia', 'nota')
exact<string>()(impression.participant)
exact<string>()(impression.text)
// @ts-expect-error impress returns no seq or type
impression.seq

const request = exact<RoomRequest | null>()(room.request('Rui'))
const revised = exact<RoomRequest | null>()(room.revise(request, 'alta'))
exact<boolean>()(room.withdraw(revised))
room.request('Rui', 'media', { topic: 'prazo' })
const offer = exact<GrantedTurn | null>()(room.grant())
const active = exact<ActiveTurn | null>()(room.start(offer, { returnTo: 'Lia' }))
exact<GrantedTurn | ActiveTurn | null>()(room.state.turn)
exact<(turn: GrantedTurn | ActiveTurn, by: string) => ActiveTurn | null>()(room.interrupt)
exact<boolean>()(room.yieldTurn(active))
exact<string | null>()(room.state.pendingReturn)
exact<string | null>()(room.resolveReturn({ relevant: true, turn: active }))
exact<readonly string[]>()(room.state.participants)
exact<readonly RoomRequest[]>()(room.state.queue)
exact<Readonly<Record<string, string>>>()(room.state.impressions)
exact<readonly RoomEvent[]>()(room.events)
exact<() => void>()(off)()
exact<RoomEvent>()(new Room(members).apply(room.events[0]))
exact<Room>()(Room.fromEvents(members, room.events))

const oficina = new OficinaRoom(members)
const entrada = { autor: 'Rui', impressao: { alvo: 'prazo', posicao: 'rever', urgencia: 'alta' } }
const registered = oficina.register(entrada, { atitude: 'intervir' })
exact<'withdrawn' | 'impressed_only' | 'revised' | 'requested'>()(registered.action)
if (registered.action === 'requested') exact<RoomRequest | null>()(registered.token)
const [target] = oficina.activeTargets('Rui')
exact<string>()(target.autor)
exact<string | undefined>()(target.alvo)
exact<Urgency>()(target.urgency)
exact<number>()(target.id)
exact<number>()(target.version)

oficina.setHumanPressed(false)
exact<boolean>()(oficina.humanPressed)
const result = await oficina.negotiateNext(async ({ token }) => {
  exact<RoomRequest>()(token)
  return { acao: 'ceder' }
}, { returnTo: 'Lia' })
if (!result.granted) throw new Error(result.reason)
exact<GrantedTurn>()(result.offer)
const current = exact<ActiveTurn | null>()(result.active)
exact<boolean>()(oficina.yieldCurrent(current))
exact<string | null>()(oficina.resolveReturn(true))
exact<Room>()(oficina.room)
exact<readonly string[]>()(oficina.state.participants)
exact<OficinaRoom>()(OficinaRoom.fromEvents(members, oficina.events))
// @ts-expect-error undeclared members are errors
oficina.missing
exact<OficinaRoom>()(loadOficinaRoom(members, 'missing.jsonl'))
exact<number>()(openOficinaRoom(members, 'missing.jsonl').sync())
exact<Room>()(loadRoom('missing.jsonl', members))
exact<(file: string, ev: RoomEvent) => void>()(append)

const decision = exact<GateDecision>()(gate({ text: 'uh-huh', durationMs: 250, keptSpeaking: false }, { ease: 0.5 }))
exact<GateAction>()(decision.action)
exact<string>()(decision.reason)
exact<GateDecision>()(gate('espera'))
