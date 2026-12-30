import { useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from './Board'
import { Victory } from './Victory'
import { fast } from './engine'
import { outcome, read, save, colorName } from './game'
import type { Prefs } from './players'
import { endings } from './endings'
export function Endgames({ prefs, back }: { prefs: Prefs; back: () => void }) {
  const [i, pick] = useState(0)
  const [done, mark] = useState(() => read<string[]>('labSolved', []))
  const [moves, set] = useState<string[]>([])
  const [hint, show] = useState(false),
    [error, fail] = useState(false),
    [retry, again] = useState(0)
  const [suggest, tell] = useState('')
  const [name, fen, goal, tip] = endings[i]
  const side = new Chess(fen).turn()
  const board = useMemo(() => {
    const b = new Chess(fen)
    moves.forEach((m) => b.move(m))
    return b
  }, [moves, fen])
  const end = outcome(board),
    mine = board.turn() === side
  const success =
    !!end &&
    (end.result === (side === 'w' ? '1-0' : '0-1') || (goal === 'Draw' && end.result === '1/2-1/2'))
  useEffect(() => {
    if (success && !done.includes(name)) {
      const next = [...done, name]
      mark(next)
      save('labSolved', next)
    }
  }, [success, name])
  useEffect(() => {
    if (end || (mine && !hint)) return
    const ac = new AbortController()
    const timer = setTimeout(
      () => {
        fast
          .search(fen + (moves.length ? ' moves ' + moves.join(' ') : ''), { ms: 600 }, ac.signal)
          .then(({ best }) => {
            if (ac.signal.aborted) return
            new Chess(board.fen()).move(best)
            if (mine) tell(best)
            else set([...moves, best])
          })
          .catch(() => {
            if (!ac.signal.aborted) fail(true)
          })
      },
      mine ? 0 : 250,
    )
    return () => {
      clearTimeout(timer)
      ac.abort()
    }
  }, [moves, fen, hint, retry])
  function reset(index: number, line: string[] = []) {
    pick(index)
    set(line)
    show(false)
    tell('')
    fail(false)
  }
  return (
    <section className="workbench">
      <div className="row between">
        <button className="link" onClick={back}>
          ‹ Learn
        </button>
        <span>
          {done.length} / {endings.length} solved
        </span>
      </div>
      <h1>Endgame Laboratory</h1>
      <div className="visionGrid">
        <div style={{ position: 'relative' }}>
          <Board
            {...prefs}
            helpers
            bottom={side}
            fen={board.fen()}
            last={moves.at(-1)}
            arrow={suggest || undefined}
            move={mine && !end ? (m) => reset(i, [...moves, m]) : undefined}
          />
          {success && <Victory title="Solved" />}
        </div>
        <div className="labStack">
          <select aria-label="Endgame position" value={i} onChange={(e) => reset(+e.target.value)}>
            {endings.map(([label], j) => (
              <option key={j} value={j}>
                {done.includes(label) ? '✓ ' : ''}
                {j + 1}. {label}
              </option>
            ))}
          </select>
          <b>
            {goal} as {colorName(side)} · Stockfish 19 Lite
          </b>
          <p>{tip}</p>
          <div className="watchReport" role="status">
            <strong>
              {end
                ? (success ? 'Solved' : 'Try again') + ' · ' + end.reason
                : error
                  ? 'Engine unavailable'
                  : !mine
                    ? 'Stockfish is thinking…'
                    : !hint
                      ? 'Your move'
                      : suggest
                        ? 'Try ' + new Chess(board.fen()).move(suggest).san
                        : 'Finding a move…'}
            </strong>
            <small>{board.history().slice(-10).join(' ') || 'Starting position'}</small>
          </div>
          {error && (
            <button
              className="smallBtn"
              onClick={() => {
                fail(false)
                again(retry + 1)
              }}
            >
              Retry engine
            </button>
          )}
          <div className="row between">
            <button
              className="smallBtn"
              disabled={!moves.length}
              onClick={() => reset(i, moves.slice(0, mine ? -2 : -1))}
            >
              Undo
            </button>
            <button className="smallBtn" onClick={() => reset(i)}>
              Restart
            </button>
            <button className="smallBtn" disabled={!mine || !!end || hint} onClick={() => show(true)}>
              Hint
            </button>
          </div>
          <button className="primary" onClick={() => reset((i + 1) % endings.length)}>
            Next position →
          </button>
        </div>
      </div>
    </section>
  )
}
