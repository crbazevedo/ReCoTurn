import { appendFileSync, existsSync, readFileSync, truncateSync } from 'node:fs'
import { Room } from './room.mjs'

/**
 * Append-only JSONL persistence for ReCoTurn (single-writer, zero deps).
 * Commit boundary is the trailing '\n'. Incomplete crash tails are truncated
 * ONLY after every committed line parses and validates via Room.fromEvents.
 */
export function append(file, ev) {
  appendFileSync(file, JSON.stringify(ev) + '\n', { encoding: 'utf8', flush: true })
}

export function loadRoom(file, participants) {
  if (!existsSync(file)) return new Room(participants)
  const buf = readFileSync(file)
  const lastNl = buf.lastIndexOf(0x0a)
  if (lastNl === -1) {
    const room = new Room(participants)
    if (buf.length > 0) {
      const head = buf.subarray(0, 9).toString('utf8')
      const prefix = '{"seq":1,'
      if (!prefix.startsWith(head) && !head.startsWith(prefix)) {
        throw new Error('Arquivo não parece um log ReCoTurn JSONL')
      }
      truncateSync(file, 0)
    }
    return room
  }
  const committed = buf.subarray(0, lastNl).toString('utf8')
  const events = committed
    .split('\n')
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line))
  const room = Room.fromEvents(participants, events)
  if (lastNl + 1 < buf.length) {
    truncateSync(file, lastNl + 1)
  }
  return room
}
