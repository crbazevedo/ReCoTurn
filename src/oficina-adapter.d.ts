import type { Room, RoomEvent, RoomState, Urgency } from './room.mjs'

export interface OficinaImpression {
  readonly posicao?: string
  readonly evidencia?: string
  readonly atitude?: string
  readonly urgency?: Urgency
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
  activeTargets(autor: string): string[]
  [key: string]: unknown
}

export function loadOficinaRoom(participants: readonly string[], filePath: string): OficinaRoom

export function openOficinaRoom(participants: readonly string[], filePath: string): OpenedOficinaRoom
