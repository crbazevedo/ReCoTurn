import test from 'node:test'
import assert from 'node:assert/strict'
import { benchInterrupt, policies } from './interrupt.mjs'

test('always and never yield give the two extremes, for 2 to 5 speakers', async () => {
  for (const [name, rate] of [['alwaysYield', 1], ['neverYield', 0]]) {
    const { yieldedTo, bySpeakers } = await benchInterrupt(policies[name])
    assert.deepEqual(Object.keys(bySpeakers), ['2', '3', '4', '5'])
    for (const { interruptions, backchannels } of [yieldedTo, ...Object.values(bySpeakers)]) {
      assert.equal(interruptions.rate, rate)
      assert.equal(backchannels.rate, rate)
    }
  }
})

test('the two rates are counted apart', async () => {
  const { yieldedTo } = await benchInterrupt(({ text }) => text === 'uh-huh')
  assert.equal(yieldedTo.interruptions.yielded, 0)
  assert.equal(yieldedTo.backchannels.yielded, 2)
})

test('same seed, same calls; decide never sees the label or its own answers', async () => {
  const calls = async (seed, answer) => {
    const seen = []
    await benchInterrupt(async (utterance, context) => {
      seen.push({ utterance, context })
      return answer
    }, { seed })
    return seen
  }
  const seen = await calls(7, true)
  assert.deepEqual(seen, await calls(7, false))
  assert.notDeepEqual(seen, await calls(8, true))
  for (const { utterance, context } of seen) {
    assert.deepEqual(Object.keys(utterance), ['participant', 'text'])
    assert.deepEqual(Object.keys(context), ['speaker', 'saying', 'participants', 'history'])
  }
})

test('an answer that is not true or false is refused', async () => {
  await assert.rejects(benchInterrupt(() => 'no'), TypeError)
})
