import { appendFileSync, closeSync, existsSync, fstatSync, openSync, readFileSync, readSync, truncateSync } from 'node:fs'
import { Room } from './room.mjs'

/**
 * Append-only JSONL persistence for ReCoTurn (single-writer, zero deps).
 * Commit boundary is the trailing '\n'. Incomplete crash tails are truncated
 * ONLY after every committed line parses and validates via Room.fromEvents.
 *
 * `append` refuses an event that is not the next one, so a session that missed
 * another session's writes can't damage the log. After any refusal, stop
 * appending and reload: only `seq` is compared, not where the event came from.
 * This does not make simultaneous writers safe.
 */
export function append(file, ev) {
  const fd = openSync(file, 'a+')
  try {
    const next = lastSeq(fd) + 1
    if (ev.seq !== next) {
      throw new RangeError(`Sequência inválida: o log espera ${next}, recebeu ${ev.seq}. Outra sessão pode ter gravado; recarregue com loadRoom`)
    }
    try {
      appendFileSync(fd, JSON.stringify(ev) + '\n', { encoding: 'utf8', flush: true })
    } catch (err) {
      throw Object.assign(err, { writeAttempted: true }) // part or all of the line may be in the file
    }
  } finally {
    closeSync(fd)
  }
}

const BLOCK = 4096

/** `seq` of the last committed line, reading back from the end. 0 for an empty log. */
function lastSeq(fd) {
  let pos = fstatSync(fd).size
  let tail = Buffer.alloc(0)
  while (pos > 0) {
    const size = Math.min(BLOCK, pos)
    const block = Buffer.alloc(size)
    if (readSync(fd, block, 0, size, pos - size) !== size) throw new Error('Log ReCoTurn mudou durante a leitura')
    pos -= size
    tail = Buffer.concat([block, tail])
    if (tail[tail.length - 1] !== 0x0a) throw new Error('Log ReCoTurn termina em linha incompleta; recarregue com loadRoom')
    let end = tail.length
    while (end > 0 && tail[end - 1] === 0x0a) end -= 1
    if (end === 0) {
      tail = tail.subarray(0, 1) // only blank lines so far
      continue
    }
    const nl = tail.lastIndexOf(0x0a, end - 1)
    if (nl === -1 && pos > 0) continue
    let seq
    try { seq = JSON.parse(tail.toString('utf8', nl + 1, end))?.seq } catch { /* reported below */ }
    if (!Number.isInteger(seq) || seq < 1) throw new Error('Última linha do log ReCoTurn é ilegível')
    return seq
  }
  return 0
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
