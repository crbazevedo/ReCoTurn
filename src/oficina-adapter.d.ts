// './room.mjs' would resolve to the JavaScript file, not to these declarations.
import type { ActiveTurn, GrantedTurn, Room, RoomEvent, RoomRequest, RoomState, Urgency } from './room.d.ts'

export interface OficinaImpression {
  readonly alvo: string
  readonly posicao?: string
  readonly evidencia?: string
  /** Any value outside `Urgency` becomes 'incerta'. */
  readonly urgencia?: string
  readonly estado?: string
}

export interface OficinaTarget {
  readonly autor: string
  readonly alvo: string | undefined
  readonly urgency: Urgency
  readonly id: number
  readonly version: number
}

export type RegisterResult =
  | { readonly action: 'withdrawn' | 'impressed_only'; readonly alvo: string }
  | { readonly action: 'revised' | 'requested'; readonly token: RoomRequest | null }

export interface NegotiationContext {
  readonly participant: string
  readonly alvo: string | undefined
  readonly token: RoomRequest
}

/** Only 'ceder' and 'breve' grant the turn; anything else declines. */
export type NegotiationReply = { readonly acao?: string } | null | undefined

export type NegotiationRefusal =
  'human_active' | 'unavailable' | 'human_interrupted' | 'stale_token' | 'declined' | 'queue_changed'

export type NegotiationResult =
  | { readonly granted: false; readonly reason: NegotiationRefusal }
  | {
      readonly granted: true
      readonly offer: GrantedTurn
      readonly active: ActiveTurn | null
      readonly acao: 'ceder' | 'breve'
      readonly alvo: string | undefined
    }

export interface OpenedOficinaRoom {
  readonly room: OficinaRoom
  readonly persistedCount: number
  sync(): number
}

export class OficinaRoom {
  constructor(participants: readonly string[], room?: Room | null)
  static fromEvents(participants: readonly string[], events: readonly RoomEvent[]): OficinaRoom
  readonly room: Room
  readonly events: readonly RoomEvent[]
  readonly state: RoomState
  readonly humanPressed: boolean
  setHumanPressed(pressed: boolean): void
  activeTargets(autor: string): OficinaTarget[]
  register(
    entrada: { readonly autor: string; readonly impressao: OficinaImpression },
    resultado: { readonly atitude?: string }
  ): RegisterResult
  negotiateNext(
    negotiateFn: (context: NegotiationContext) => NegotiationReply | Promise<NegotiationReply>,
    options?: { returnTo?: string }
  ): Promise<NegotiationResult>
  yieldCurrent(turn: GrantedTurn | ActiveTurn): boolean
  resolveReturn(relevant: boolean): string | null
}

export function loadOficinaRoom(participants: readonly string[], filePath: string): OficinaRoom

export function openOficinaRoom(participants: readonly string[], filePath: string): OpenedOficinaRoom
