import type { Room, RoomEvent } from './room.mjs'

export function append(file: string, ev: RoomEvent): void
export function loadRoom(file: string, participants: readonly string[]): Room
