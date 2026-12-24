import test from 'node:test'
import assert from 'node:assert/strict'
import { gate } from '../src/gate.mjs'
import { gate as exportedGate } from 'recoturn-local/gate'
import { benchInterrupt, policies } from '../bench/interrupt.mjs'

// Held-out evaluation cases (24 cases: 12 EN, 12 PT; 6 interruptions + 6 backchannels each).
// Written BEFORE implementing or tuning src/gate.mjs, with no phrases copied from bench/interrupt.mjs.
export const heldOutCases = [
  // English backchannels (6)
  { lang: 'en', label: 'backchannel', text: 'aha, I see' },
  { lang: 'en', label: 'backchannel', text: 'gotcha' },
  { lang: 'en', label: 'backchannel', text: 'fair point, keep going' },
  { lang: 'en', label: 'backchannel', text: 'oh wow, seriously?' },
  { lang: 'en', label: 'backchannel', text: 'mhm, that tracks' },
  { lang: 'en', label: 'backchannel', text: 'love that, my team tried the same thing last quarter and it saved hours' },

  // English interruptions (6)
  { lang: 'en', label: 'interruption', text: 'hang on, check the valve first' },
  { lang: 'en', label: 'interruption', text: 'actually, we already deprecated that endpoint' },
  { lang: 'en', label: 'interruption', text: 'excuse me, which environment is this running in?' },
  { lang: 'en', label: 'interruption', text: 'skip that part' },
  { lang: 'en', label: 'interruption', text: 'no, that will wipe the staging data' },
  { lang: 'en', label: 'interruption', text: 'um, I need to jump in before we sign off' },

  // Portuguese backchannels (6)
  { lang: 'pt', label: 'backchannel', text: 'aham' },
  { lang: 'pt', label: 'backchannel', text: 'entendi, pode seguir' },
  { lang: 'pt', label: 'backchannel', text: 'com certeza' },
  { lang: 'pt', label: 'backchannel', text: 'nossa, que legal' },
  { lang: 'pt', label: 'backchannel', text: 'pois é, faz todo sentido' },
  { lang: 'pt', label: 'backchannel', text: 'verdade, eu também passei por isso na semana passada' },

  // Portuguese interruptions (6)
  { lang: 'pt', label: 'interruption', text: 'peraí, você salvou o arquivo antes?' },
  { lang: 'pt', label: 'interruption', text: 'desculpa cortar, mas o cliente já ligou' },
  { lang: 'pt', label: 'interruption', text: 'não, esse valor está errado' },
  { lang: 'pt', label: 'interruption', text: 'calma, volta um slide' },
  { lang: 'pt', label: 'interruption', text: 'olha, na verdade a senha expirou ontem' },
  { lang: 'pt', label: 'interruption', text: 'vamos parar por aqui e testar primeiro' }
]

const rank = { ignore: 0, unsure: 1, yield: 2 }

test('gate returns frozen { action, reason } and accepts string or object input', () => {
  const a = gate('uh-huh')
  const b = gate({ text: 'uh-huh' })
  assert.deepEqual(a, b)
  assert.equal(Object.isFrozen(a), true)
  assert.ok(['yield', 'ignore', 'unsure'].includes(a.action))
  assert.equal(typeof a.reason, 'string')
  assert.ok(a.reason.length > 0)
})

test('gate validates input and options strictly', () => {
  assert.throws(() => gate(null), TypeError)
  assert.throws(() => gate(42), TypeError)
  assert.throws(() => gate([]), TypeError)
  assert.throws(() => gate({}), TypeError)
  assert.throws(() => gate({ text: 'oi' }, 'bad'), TypeError)
  assert.throws(() => gate({ text: 'oi' }, []), TypeError)
  assert.throws(() => gate({ text: 'oi' }, { ease: -0.1 }), RangeError)
  assert.throws(() => gate({ text: 'oi' }, { ease: 1.1 }), RangeError)
  assert.throws(() => gate({ text: 'oi' }, { ease: Number.NaN }), RangeError)
  assert.throws(() => gate({ text: 'oi', durationMs: -1 }), RangeError)
  assert.throws(() => gate({ text: 'oi', keptSpeaking: 'yes' }), TypeError)
})

test('gate answers unsure when words cannot settle it', () => {
  for (const text of ['', '...', 'well', 'então', 'talvez', 'maybe']) {
    const res = gate({ text })
    assert.equal(res.action, 'unsure', `expected unsure for "${text}", got ${res.action} (${res.reason})`)
  }
})

test('optional facts (durationMs, keptSpeaking) help resolve ambiguous speech', () => {
  const bare = gate({ text: 'então' })
  assert.equal(bare.action, 'unsure')

  const continued = gate({ text: 'então', durationMs: 1800, keptSpeaking: true })
  assert.equal(continued.action, 'yield')

  const stoppedShort = gate({ text: 'então', durationMs: 220, keptSpeaking: false })
  assert.notEqual(stoppedShort.action, 'yield')
})

test('ease dial is monotonically non-decreasing across ignore < unsure < yield', () => {
  const dials = [0, 0.2, 0.4, 0.5, 0.6, 0.8, 1]
  const probes = [
    ...heldOutCases.map((c) => ({ text: c.text })),
    { text: '' },
    { text: 'well' },
    { text: 'então', durationMs: 900 },
    { text: 'então', keptSpeaking: true }
  ]

  for (const input of probes) {
    let prev = -1
    for (const ease of dials) {
      const { action } = gate(input, { ease })
      assert.ok(rank[action] >= prev, `non-monotonic for "${input.text}" at ease=${ease}: ${action}`)
      prev = rank[action]
    }
  }
})

test('held-out set (24 cases, EN + PT) summary', (t) => {
  const stats = {
    interruption: { yield: 0, ignore: 0, unsure: 0, total: 0 },
    backchannel: { yield: 0, ignore: 0, unsure: 0, total: 0 }
  }
  for (const c of heldOutCases) {
    const res = gate({ text: c.text })
    stats[c.label].total += 1
    stats[c.label][res.action] += 1
  }
  t.diagnostic(JSON.stringify(stats))
  assert.equal(stats.interruption.total, 12)
  assert.equal(stats.backchannel.total, 12)
  assert.ok(stats.interruption.yield > stats.backchannel.yield)
})

test('bench/interrupt beats wordList on both counts and is monotonic in ease', async () => {
  assert.equal(exportedGate, gate)
  const wordList = await benchInterrupt(policies.wordList)
  const atDefault = await benchInterrupt(policies.gate)
  assert.ok(atDefault.yieldedTo.interruptions.yielded > wordList.yieldedTo.interruptions.yielded)
  assert.ok(atDefault.yieldedTo.backchannels.yielded < wordList.yieldedTo.backchannels.yielded)

  let prevInterruptions = -1
  for (const ease of [0, 0.25, 0.5, 0.75, 1]) {
    const res = await benchInterrupt((u) => gate(u, { ease }).action === 'yield')
    assert.ok(res.yieldedTo.interruptions.yielded >= prevInterruptions)
    prevInterruptions = res.yieldedTo.interruptions.yielded
  }
})

test('RCT-23: whole words only, and "para" stops the speaker only at the start', () => {
  for (const [text, action] of [
    ['Depois ele cancelou a compra?', 'yield'], ['Depois eu mando o relatório', 'unsure'],
    ['bom para todos', 'unsure'], ['Para, a gravação caiu', 'yield'], ['faz sentido', 'ignore']
  ]) assert.equal(gate({ text }).action, action, text)
})
