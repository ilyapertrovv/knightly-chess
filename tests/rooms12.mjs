import { studyRoom } from '../ship/logic/study.mjs'
import { room } from '../ship/logic/game.mjs'
import { storage } from '../ship/storage.mjs'
import { mkdtempSync } from 'node:fs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
const data = storage(mkdtempSync('/dev/shm/rooms12-')),
  store = data.store
const ids = Array.from({ length: 10 }, () => randomUUID())
ids.forEach((id, i) =>
  store.setJSON('players/' + id, { username: 'Test' + i, elo: 1200 }),
)
const reply = (x) => x,
  error = (msg, status = 400) => ({ msg, status })
let code
const api = (i, op, params = {}) =>
  studyRoom({
    store,
    u: { id: ids[i] },
    body: { op, code, ...params },
    reply,
    error,
  })
const open = await api(0, 'create')
code = open.code
assert.equal((await api(1, 'read')).status, 403)
assert.equal((await api(1, 'join')).rev, 0)
assert.equal((await api(1, 'move', { rev: 0, uci: 'e2e5' })).status, 400)
assert.equal((await api(0, 'move', { rev: 0, uci: 'e2e4' })).rev, 1)
assert.equal((await api(1, 'move', { rev: 0, uci: 'e7e5' })).status, 409)
assert.equal((await api(1, 'move', { rev: 1, uci: 'e7e5' })).rev, 2)
assert.deepEqual((await api(0, 'read')).moves, ['e2e4', 'e7e5'])
assert.deepEqual((await api(1, 'undo', { rev: 2 })).moves, ['e2e4'])
for (let i = 2; i < 8; i++) assert.equal((await api(i, 'join')).rev, 3)
assert.equal((await api(8, 'join')).status, 403)
const create = await room(
  store,
  ids[0],
  { action: 'create', time: 6, quiet: true, color: 'black' },
  reply,
  error,
)
const join = await room(
  store,
  ids[1],
  { action: 'join', code: create.code },
  reply,
  error,
)
assert.equal(join.side, 'w')
assert.equal(join.players.b, 'Test0')
const get = (i, action, params = {}) =>
  room(
    store,
    ids[i],
    { action, id: join.id, code: create.code, ply: 0, ...params },
    reply,
    error,
  )
assert.equal((await get(0, 'poll')).side, 'b')
assert.equal((await get(1, 'chat', { text: 'test' })).status, 403)
assert.equal((await get(1, 'move', { uci: 'e2e4' })).moves.length, 1)
console.log(
  'PASS analysis invite, sync, undo, stale writes, permissions, seat selection and quiet game',
)
data.close()
