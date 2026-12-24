import test from 'node:test'
import assert from 'node:assert/strict'
import { OficinaRoom } from '../src/oficina-adapter.mjs'

function makeEntrada(autor, alvo, overrides = {}) {
  return {
    autor,
    impressao: {
      tipo: 'premissa',
      alvo,
      posicao: 'Rever o risco',
      evidencia: 'Teste do piloto',
      urgencia: 'media',
      estado: 'provisoria',
      ...overrides,
    },
  }
}

test('uma reflexão pode terminar sem pedido na fila', () => {
  const sala = new OficinaRoom(['produto', 'qualidade', 'engenharia'])
  const res = sala.register(makeEntrada('qualidade', 'teclado'), { id: 'a', atitude: 'esperar' })
  assert.equal(res.action, 'impressed_only')
  assert.equal(sala.state.queue.length, 0)
  assert.ok(sala.state.impressions.qualidade.includes('teclado'))
})

test('revisão retira apenas o pedido do alvo corrigido e promove o segundo alvo', () => {
  const sala = new OficinaRoom(['produto', 'qualidade', 'engenharia'])
  sala.register(makeEntrada('qualidade', 'teclado', { urgencia: 'media' }), { id: 'a', atitude: 'sinalizar' })
  sala.register(makeEntrada('qualidade', 'reversão', { urgencia: 'baixa' }), { id: 'b', atitude: 'esclarecer' })
  assert.equal(sala.activeTargets('qualidade').length, 2)
  assert.equal(sala.state.queue.length, 2)
  assert.equal(sala.state.queue[0].topic, 'teclado')

  sala.register(makeEntrada('qualidade', 'teclado', { estado: 'retirada' }), { id: 'c', atitude: 'retirar' })
  assert.deepEqual(sala.activeTargets('qualidade').map(x => x.alvo), ['reversão'])
  assert.equal(sala.state.queue.length, 1)
  assert.equal(sala.state.queue[0].topic, 'reversão')
})

test('negociação assíncrona concede quando nada muda', async () => {
  const sala = new OficinaRoom(['produto', 'qualidade'])
  sala.register(makeEntrada('qualidade', 'teclado', { urgencia: 'alta' }), { id: 'a', atitude: 'intervir' })
  const res = await sala.negotiateNext(async () => ({ acao: 'ceder' }), { returnTo: 'produto' })
  assert.equal(res.granted, true)
  assert.equal(res.alvo, 'teclado')
  assert.equal(sala.state.turn.participant, 'qualidade')
  assert.equal(sala.state.turn.returnTo, 'produto')

  sala.yieldCurrent(res.active)
  assert.equal(sala.state.pendingReturn, 'produto')
  assert.equal(sala.resolveReturn(true), 'produto')
})

test('negociação assíncrona aborta se houver intervenção humana durante o await', async () => {
  const sala = new OficinaRoom(['produto', 'qualidade'])
  sala.register(makeEntrada('qualidade', 'teclado', { urgencia: 'alta' }), { id: 'a', atitude: 'intervir' })
  const deferred = Promise.withResolvers()
  const promise = sala.negotiateNext(() => deferred.promise)

  sala.setHumanPressed(true)
  deferred.resolve({ acao: 'ceder' })

  const res = await promise
  assert.equal(res.granted, false)
  assert.equal(res.reason, 'human_interrupted')
  assert.equal(sala.state.turn, null)
})

test('negociação assíncrona aborta se o pedido for retirado ou revisado durante o await', async () => {
  const sala = new OficinaRoom(['produto', 'qualidade'])
  sala.register(makeEntrada('qualidade', 'teclado', { urgencia: 'media' }), { id: 'a', atitude: 'intervir' })
  const deferred = Promise.withResolvers()
  const promise = sala.negotiateNext(() => deferred.promise)

  sala.register(makeEntrada('qualidade', 'teclado', { estado: 'retirada' }), { id: 'b', atitude: 'retirar' })
  deferred.resolve({ acao: 'ceder' })

  const res = await promise
  assert.equal(res.granted, false)
  assert.equal(res.reason, 'stale_token')
  assert.equal(sala.state.turn, null)
})

test("OficinaRoom.fromEvents hydrates #tokens so revise and withdraw work after replay", () => {
  const members = ["product", "quality"];
  const src = new OficinaRoom(members);
  src.register({ autor: "quality", impressao: { alvo: "keyboard", urgencia: "media", posicao: "lag" } }, { atitude: "intervir" });
  const replayed = OficinaRoom.fromEvents(members, src.events);
  const rev = replayed.register({ autor: "quality", impressao: { alvo: "keyboard", urgencia: "alta", posicao: "blocking" } }, { atitude: "intervir" });
  assert.equal(rev.action, "revised");
  assert.equal(rev.token.version, 2);
  const wd = replayed.register({ autor: "quality", impressao: { alvo: "keyboard", urgencia: "alta", estado: "retirada" } }, { atitude: "retirar" });
  assert.equal(wd.action, "withdrawn");
  assert.equal(replayed.state.queue.length, 0);
});

test('Grok review: OficinaRoom selective case-insensitive withdrawal after replay preserves sibling target', () => {
  const members = ['Mod', 'Pivoter']
  const src = new OficinaRoom(members)
  src.register(makeEntrada('Pivoter', 'Budget', { urgencia: 'media' }), { id: 'b1', atitude: 'intervir' })
  src.register(makeEntrada('Pivoter', 'Hiring', { urgencia: 'media' }), { id: 'h1', atitude: 'intervir' })
  const hiringBefore = src.state.queue.find((q) => q.topic === 'Hiring')
  assert.ok(hiringBefore)

  const replayed = OficinaRoom.fromEvents(members, src.events)
  replayed.register(makeEntrada('Pivoter', 'budget', { estado: 'retirada' }), { id: 'w1', atitude: 'retirar' })
  assert.deepEqual(replayed.activeTargets('Pivoter').map((t) => t.alvo), ['Hiring'])
  assert.equal(replayed.state.queue.length, 1)
  assert.equal(replayed.state.queue[0].id, hiringBefore.id)
  assert.equal(replayed.state.queue[0].version, hiringBefore.version)
})

test('v0.2.0: loadOficinaRoom hydrates from JSONL log and handles missing file cleanly', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { append } = await import('../src/store.mjs')
  const { loadOficinaRoom } = await import('../src/oficina-adapter.mjs')

  const dir = mkdtempSync(join(tmpdir(), 'rc-oficina-store-'))
  try {
    const file = join(dir, 'room.jsonl')
    const fresh = loadOficinaRoom(['Mod', 'Agent'], file)
    assert.equal(fresh.state.queue.length, 0)

    const src = new OficinaRoom(['Mod', 'Agent'])
    src.register(makeEntrada('Agent', 'Budget', { urgencia: 'media' }), { id: 'a1', atitude: 'intervir' })
    for (const ev of src.events) append(file, ev)

    const recovered = loadOficinaRoom(['Mod', 'Agent'], file)
    assert.equal(recovered.activeTargets('Agent').length, 1)
    const rev = recovered.register(makeEntrada('Agent', 'budget', { estado: 'retirada' }), { id: 'w1', atitude: 'retirar' })
    assert.equal(rev.action, 'withdrawn')
    assert.equal(recovered.state.queue.length, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('RCT-09: openOficinaRoom syncs only new events idempotently across reopen', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { openOficinaRoom } = await import('../src/oficina-adapter.mjs')

  const dir = mkdtempSync(join(tmpdir(), 'rc-open-oficina-'))
  try {
    const file = join(dir, 'live.jsonl')
    const h1 = openOficinaRoom(['Mod', 'Agent'], file)
    h1.room.register(makeEntrada('Agent', 'Alpha', { urgencia: 'media' }), { id: '1', atitude: 'intervir' })
    assert.ok(h1.sync() >= 1)
    assert.equal(h1.sync(), 0)

    const h2 = openOficinaRoom(['Mod', 'Agent'], file)
    assert.equal(h2.room.activeTargets('Agent').length, 1)
    assert.equal(h2.sync(), 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
