export type Urgency = 'alta' | 'media' | 'incerta' | 'baixa'

export interface RoomRequest {
  readonly id: number
  readonly participant: string
  readonly urgency: Urgency
  readonly version: number
  readonly topic?: string
}

export interface GrantedTurn extends RoomRequest {
  readonly phase: 'granted'
}

export interface ActiveTurn extends RoomRequest {
  readonly phase: 'active'
  readonly returnTo?: string
}

export interface RoomEvent {
  readonly seq: number
  readonly type: string
  readonly participant: string
  readonly [key: string]: unknown
}

export interface RoomImpression {
  readonly participant: string
  readonly text: string
}

export interface RoomState {
  readonly participants: ReadonlyArray<string>
  readonly turn: GrantedTurn | ActiveTurn | null
  readonly queue: ReadonlyArray<RoomRequest>
  readonly pendingReturn: string | null
  readonly impressions: Readonly<Record<string, string>>
}

export interface SubscribeOptions {
  readonly fromSeq?: number
  /** Receives what the listener throws or rejects with. Without it, the error is a process warning. */
  readonly onError?: (error: unknown, ev: RoomEvent) => void
}

export class Room {
  constructor(participants: readonly string[])
  static fromEvents(participants: readonly string[], events: readonly RoomEvent[]): Room
  readonly events: ReadonlyArray<RoomEvent>
  readonly state: RoomState
  apply(ev: RoomEvent): RoomEvent
  subscribe(listener: (ev: RoomEvent) => void, options?: SubscribeOptions): () => void
  impress(participant: string, text: string): RoomImpression
  request(participant: string, urgency?: Urgency, options?: { topic?: string }): RoomRequest | null
  revise(request: RoomRequest, urgency: Urgency): RoomRequest | null
  withdraw(request: RoomRequest): boolean
  grant(): GrantedTurn | null
  start(grant: GrantedTurn, options?: { returnTo?: string }): ActiveTurn | null
  interrupt(turn: GrantedTurn | ActiveTurn, by: string): ActiveTurn | null
  yieldTurn(turn: GrantedTurn | ActiveTurn): boolean
  resolveReturn(input: { relevant: boolean; turn?: ActiveTurn }): string | null
}
