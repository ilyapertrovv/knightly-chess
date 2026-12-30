import { Chess } from 'chess.js'
import { randomBytes } from 'node:crypto'
export async function studyRoom({ store, u, body, reply, error }) {
  const p = await store.get('players/' + u.id, { type: 'json' })
  if (!p?.username || p.ban > Date.now() || p.access?.Study === false)
    return error('Study unavailable.', 403)
  const { op, uci, rev } = body
  const code =
    op === 'create' ? randomBytes(8).toString('hex').toUpperCase() : body.code
  if (typeof code !== 'string' || !/^[A-F0-9]{16}$/.test(code))
    return error('Invalid invite.')
  const key = 'study12/' + code
  const old = await store.getWithMetadata(key, { type: 'json' })
  const now = Date.now()
  const data = old?.data ?? {
    moves: [],
    rev: 0,
    expires: now + 86400000,
    users: [u.id],
  }
  if (data.expires <= now || (!old && op !== 'create'))
    return error('Room unavailable.', 404)
  if (old && op === 'create') return error('Try a new code.', 409)
  let changed = op === 'create'
  if (!data.users.includes(u.id)) {
    if (op !== 'join' || data.users.length >= 8)
      return error('Join with the invite code or check room capacity.', 403)
    data.users.push(u.id)
    changed = true
  }
  if (op === 'move' || op === 'undo') {
    if (rev !== data.rev)
      return error('Position changed. Check the board and try again.', 409)
    if (op === 'undo') {
      if (!data.moves.length) return error('No moves to undo.')
      data.moves.pop()
    } else {
      if (
        typeof uci !== 'string' ||
        !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci) ||
        data.moves.length >= 200
      )
        return error('Check the move or undo a move.')
      const b = new Chess()
      for (const m of data.moves) b.move(m)
      if (
        b.isGameOver() ||
        !b.moves({ verbose: true }).some((m) => m.lan === uci)
      )
        return error('Illegal move.')
      data.moves.push(uci)
    }
    data.rev++
    changed = true
  }
  if (
    changed &&
    !(
      await store.setJSON(
        key,
        data,
        old ? { onlyIfMatch: old.etag } : { onlyIfNew: true },
      )
    ).modified
  )
    return error('Room changed. Try again.', 409)
  return reply({ code, moves: data.moves, rev: data.rev })
}
