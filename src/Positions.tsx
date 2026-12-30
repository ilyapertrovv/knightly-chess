import { useState } from 'react'
import { DEFAULT_POSITION, SQUARES, type PieceSymbol } from 'chess.js'
import { Soft } from './Soft'
import { validated } from './game'
import type { Prefs } from './players'

export function position(text: string) {
  const b = validated(text)
  for (const c of ['w', 'b'] as const) {
    const men = b
      .board()
      .flat()
      .filter((p) => p?.color === c)
    if (men.length > 16 || men.filter((p) => p?.type === 'p').length > 8)
      throw Error('Too many pieces for one side.')
    const counts = (type: string) => men.filter((p) => p?.type === type).length
    const promoted =
      Math.max(0, counts('q') - 1) + ['n', 'r', 'b'].reduce((sum, t) => sum + Math.max(0, counts(t) - 2), 0)
    if (counts('p') + promoted > 8) throw Error('Extra pieces require promoted pawns.')
    const rank = c === 'w' ? '1' : '8'
    for (const [letter, file] of [
      ['K', 'h'],
      ['Q', 'a'],
    ] as const) {
      if (!text.split(' ')[2].includes(c === 'w' ? letter : letter.toLowerCase())) continue
      const k = b.get(c === 'w' ? 'e1' : 'e8'),
        r = b.get((file + rank) as 'a1' | 'a8' | 'h1' | 'h8')
      if (k?.color !== c || k.type !== 'k' || r?.color !== c || r.type !== 'r')
        throw Error('Castling requires the original king and rook squares.')
    }
  }
  if (b.isGameOver()) throw Error('This position is already over. Adjust the board or side to move.')
  return b.fen()
}
function cells(text: string) {
  return text
    .split(' ')[0]
    .replaceAll('/', '')
    .replace(/[1-8]/g, (v) => '.'.repeat(+v))
    .split('')
}
function layout(squares: string[]) {
  return Array.from({ length: 8 }, (_, i) =>
    squares
      .slice(i * 8, i * 8 + 8)
      .join('')
      .replace(/\.+/g, (v) => String(v.length)),
  ).join('/')
}
function icon(p: string) {
  return p === '.' ? (
    'Erase'
  ) : (
    <Soft color={p === p.toUpperCase() ? 'w' : 'b'} type={p.toLowerCase() as PieceSymbol} />
  )
}
export function Positions({
  prefs,
  initial,
  active,
  play,
  study,
}: {
  prefs: Prefs
  initial?: string
  active: boolean
  play: (fen: string) => void
  study: (fen: string) => void
}) {
  const [text, type] = useState(initial || DEFAULT_POSITION),
    [tool, pick] = useState('P'),
    [error, fail] = useState(''),
    [flip, rotate] = useState(false)
  const [fen, set] = useState(text)
  const squares = cells(fen),
    [, side, rights] = fen.split(' ')
  function update(next: string) {
    set(next)
    type(next)
    fail('')
  }
  function apply(action: (s: string) => void) {
    try {
      action(position(text.trim()))
    } catch (e) {
      fail((e as Error).message)
    }
  }
  return (
    <section className="workbench">
      <h1>Custom Starting Positions</h1>
      <div className="visionGrid">
        <div className={'editorGrid ' + prefs.theme}>
          {squares.map((_, j) => {
            const i = flip ? 63 - j : j,
              p = squares[i]
            return (
              <button
                key={i}
                aria-label={SQUARES[i] + ' ' + p}
                className={(i + Math.floor(i / 8)) % 2 ? 'dark' : 'light'}
                onClick={() => {
                  const next = squares.slice()
                  next[i] = p === tool ? '.' : tool
                  update(layout(next) + ' ' + side + ' - - 0 1')
                }}
              >
                {p !== '.' && icon(p)}
              </button>
            )
          })}
        </div>
        <div className="labStack">
          <b>Place pieces</b>
          <small>
            Select a piece, then a square. Select the same piece again on the board to remove it. Editing
            resets castling rights.
          </small>
          <div className="editorTools">
            {'KQRBNPkqrbnp'.split('').map((p) => (
              <button
                key={p}
                aria-label={(p === p.toUpperCase() ? 'White ' : 'Black ') + p.toUpperCase()}
                aria-pressed={tool === p}
                onClick={() => pick(p)}
              >
                {icon(p)}
              </button>
            ))}
          </div>
          <div className="row between">
            <button className="smallBtn" aria-pressed={tool === '.'} onClick={() => pick('.')}>
              Erase
            </button>
            <button className="smallBtn" onClick={() => update('8/8/8/8/8/8/8/8 w - - 0 1')}>
              Clear
            </button>
            <button className="smallBtn" onClick={() => update(DEFAULT_POSITION)}>
              Reset
            </button>
            <button className="smallBtn" onClick={() => rotate(!flip)}>
              Flip
            </button>
          </div>
          <select
            aria-label="Turn"
            value={side}
            onChange={(e) => update(layout(squares) + ' ' + e.target.value + ' ' + rights + ' - 0 1')}
          >
            <option value="w">White to move</option>
            <option value="b">Black to move</option>
          </select>
          <div className="row between">
            Castling
            {'KQkq'.split('').map((k) => (
              <label className="castle12" key={k} title={(k===k.toUpperCase()?"White":"Black")+(k.toLowerCase()==="k"?" kingside":" queenside")}>
                <input
                  type="checkbox"
                  checked={rights.includes(k)}
                  onChange={() =>
                    update(
                      layout(squares) +
                        ' ' +
                        side +
                        ' ' +
                        ('KQkq'
                          .split('')
                          .filter((c) => (c === k ? !rights.includes(c) : rights.includes(c)))
                          .join('') || '-') +
                        ' - 0 1',
                    )
                  }
                />
                <span>{k===k.toUpperCase()?'♔':'♚'} {k.toLowerCase()==='k'?'O-O':'O-O-O'}</span>
              </label>
            ))}
          </div>
          <label>
            Position FEN
            <textarea className="fen12" rows={3} spellCheck={false} value={text} onChange={(e) => type(e.target.value)} />
          </label>
          <button className="link" onClick={() => apply(update)}>
            Load FEN
          </button>
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button className="smallBtn" onClick={() => apply(study)}>
              Study position
            </button>
            <button className="primary" disabled={active} onClick={() => apply(play)}>
              Choose bot →
            </button>
          </div>
          {active && <small>Finish your active game to start a new one.</small>}
        </div>
      </div>
    </section>
  )
}
