/**
 * RCT-07: OficinaRoom + loadOficinaRoom() crash-replay soak test for all 4 SYN-01 personas.
 * Verifies persistence, `#tokens` hydration, restraint, and speaker attribution across JSONL recovery.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { OficinaRoom, loadOficinaRoom } from '../src/oficina-adapter.mjs'
import { append } from '../src/store.mjs'

function entry(autor, alvo, overrides = {}) {
  return {
    autor,
    impressao: {
      tipo: 'premissa',
      alvo,
      posicao: 'Rever ponto',
      evidencia: 'SYN-01 replay',
      urgencia: 'media',
      estado: 'provisoria',
      ...overrides
    }
  }
}

test('RCT-07: all 4 SYN-01 personas survive mid-session JSONL crash & loadOficinaRoom() replay', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-syn01-replay-'))
  try {
    const file = join(dir, 'session.jsonl')
    const members = ['Mod', 'Interrupter', 'Pivoter', 'Observer', 'Dissenter']
    const s1 = new OficinaRoom(members)

    // 1. Quiet Observer restraint (no queue entry)
    s1.register(entry('Observer', 'ambient', { posicao: 'uhum' }), { id: 'o1', atitude: 'esperar' })
    // 2. Topic-Pivoter concurrent targets
    s1.register(entry('Pivoter', 'Budget', { urgencia: 'media' }), { id: 'p1', atitude: 'intervir' })
    s1.register(entry('Pivoter', 'Hiring', { urgencia: 'media' }), { id: 'p2', atitude: 'intervir' })
    // 3. Conflicting Dissenter
    s1.register(entry('Dissenter', 'release', { urgencia: 'media', posicao: 'dissent: wait' }), { id: 'd1', atitude: 'sinalizar' })
    // 4. Impatient Interrupter high urgency
    s1.register(entry('Interrupter', 'barge-in', { urgencia: 'alta' }), { id: 'i1', atitude: 'intervir' })

    for (const ev of s1.events) append(file, ev)

    // Crash & recover via loadOficinaRoom()
    const recovered = loadOficinaRoom(members, file)
    assert.equal(recovered.activeTargets('Observer').length, 0)
    assert.equal(recovered.activeTargets('Pivoter').length, 2)
    assert.equal(recovered.activeTargets('Dissenter').length, 1)
    assert.equal(recovered.state.queue[0].participant, 'Interrupter')

    // Case-insensitive withdrawal after crash preserves sibling target
    const wd = recovered.register(entry('Pivoter', 'budget', { estado: 'retirada' }), { id: 'p3', atitude: 'retirar' })
    assert.equal(wd.action, 'withdrawn')
    assert.deepEqual(recovered.activeTargets('Pivoter').map((t) => t.alvo), ['Hiring'])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
