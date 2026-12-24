import type { Room, Urgency } from './room.mjs'

export interface OficinaRoomOptions {
  readonly topic?: string
  readonly [key: string]: unknown
}

export class OficinaRoom {
  constructor(participants: readonly string[], options?: OficinaRoomOptions)
  readonly room: Room
  [key: string]: unknown
  submit?(participant: string, urgency: Urgency, topic?: string): unknown
}

export function loadOficinaRoom(participants: readonly string[], filePath: string): OficinaRoom
