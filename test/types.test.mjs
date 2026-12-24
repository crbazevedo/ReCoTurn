import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Room } from '../src/room.mjs'
import { OficinaRoom } from '../src/oficina-adapter.mjs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

function declared(file, header) {
  const body = read(file).split(`export ${header} {\n`)[1].split('\n}')[0]
  return [...body.matchAll(/^  (static )?(?:readonly )?(\w+)([(:])/gm)]
    .filter(([, , name]) => name !== 'constructor')
    .map(([, prefix = '', name, mark]) => prefix + name + (mark === '(' ? '()' : ''))
    .sort()
}

function actual(object, skip, prefix = '') {
  return Object.entries(Object.getOwnPropertyDescriptors(object))
    .filter(([name]) => !skip.includes(name))
    .map(([name, { value }]) => prefix + name + (typeof value === 'function' ? '()' : ''))
}

for (const [cls, file] of [[Room, '../src/room.d.ts'], [OficinaRoom, '../src/oficina-adapter.d.ts']]) {
  test(`${cls.name}: declarações iguais ao protótipo real`, () => {
    const real = [...actual(cls, ['length', 'name', 'prototype'], 'static '), ...actual(cls.prototype, ['constructor'])]
    assert.deepEqual(declared(file, `class ${cls.name}`), real.sort())
  })
}

test('RoomState declara os campos reais do estado', () => {
  assert.deepEqual(declared('../src/room.d.ts', 'interface RoomState'), Object.keys(new Room(['Lia']).state).sort())
})
