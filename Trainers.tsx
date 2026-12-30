import { useState, useMemo, useEffect } from 'react'
import { Chess } from 'chess.js'
import { Board } from './Board'
import { Steps } from './controls'
import { type Prefs, useArrows } from './players'
import { colorName, read, save } from './game'
import drills from './drills.json'
import { explain } from './explain'
export const trainers = [
  'Find the Punishment',
] as const
export type Trainer = (typeof trainers)[number]
export function TrainerPage({ mode, prefs, back }: { mode: Trainer; prefs: Prefs; back: () => void }) {
  const limit = drills.length
  const [i, set] = useState(() => read<number>('exercise-' + mode, 0) % limit)
  function next() {
    const n = (i + 1) % limit
    save('exercise-' + mode, n)
    set(n)
  }
  return (
    <section className="workbench">
      <div className="row between">
        <button className="link" onClick={back}>
          ‹ Puzzles
        </button>
        <span>
          {i + 1} / {limit}
        </span>
      </div>
      <h1>{mode}</h1>
      <Round key={i} {...{ mode, i, prefs, next }} />
    </section>
  )
}
function Round({ mode, i, prefs, next }: { mode: Trainer; i: number; prefs: Prefs; next: () => void }) {
  const q = drills[(i + 17) % drills.length]
  const [idx, seek] = useState(0),
    [done, reveal] = useState(false),
    [note, tell] = useState('')
  const data = useMemo(() => {
    const b = new Chess(q.fen)
    const prev = b.move(q.moves[0])
    const start = b.fen(),
      line = (q.moves.slice(1)).map((m) => b.move(m))
    return { start, line, prev }
  }, [i, mode])
  const { start, line, prev } = data,
    last = line[idx - 1],
    turn = new Chess(start).turn()
  useArrows(idx, seek, line.length, !done)
  const replying = !done && idx % 2 === 1 && idx < line.length
  useEffect(() => {
    if (!replying) return
    const timer = setTimeout(() => {
      seek(idx + 1)
      tell('Your turn. Find the continuation.')
    }, 450)
    return () => clearTimeout(timer)
  }, [replying, idx])
  function show() {
    reveal(true)
    seek(1)
  }
  return (
    <div className="visionGrid">
      <div>
        <Board
          {...prefs}
          bottom={turn}
          fen={last?.after ?? start}
          last={last?.lan ?? prev?.lan}
          move={
            !done && !replying
              ? (uci) => {
                  if (uci === line[idx].lan) {
                    const finished = idx + 1 === line.length
                    seek(idx + 1)
                    reveal(finished)
                    tell(finished ? 'Correct. Line complete.' : 'Correct. Opponent is replying…')
                  } else tell('Try another move. Look for a stronger forcing line.')
                }
              : undefined
          }
        />
      </div>
      <div className="labStack">
        <b>
            { colorName(turn) + ' to move · Puzzle ' + q.rating}
        </b>
            <p>
              After {done ? prev?.san : (last?.san ?? prev?.san)},{' '}
              play the strongest response on the board.
            </p>
            {note && <strong role="status">{note}</strong>}
            {!done ? (
              <button className="smallBtn" onClick={show}>
                Show solution
              </button>
            ) : (
              <p>{explain(start, line[0].lan)}</p>
            )}
        {(done) && (
          <>
            <div className="variation">
              {line.map((m, j) => (
                <button key={j} aria-pressed={idx === j + 1} onClick={() => seek(j + 1)}>
                  {m.color === 'w' ? m.before.split(' ')[5] + '. ' : ''}
                  {m.san}
                </button>
              ))}
            </div>
            <Steps idx={idx} max={line.length} set={seek} />
          </>
        )}
        <button className="smallBtn" onClick={next}>
          Next position →
        </button>
        <small>Lichess open database · {'Puzzle ' + q.id} · CC0</small>
      </div>
    </div>
  )
}
