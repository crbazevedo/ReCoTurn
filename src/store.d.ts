import type { Room, RoomEvent } from './room.d.ts'

/** Throws RangeError if `ev` is not the next event in the log, Error if the log's end is unreadable. After a failure, reload with loadRoom. */
export function append(file: string, ev: RoomEvent): void
export function loadRoom(file: string, participants: readonly string[]): Room
