import { useState } from 'react'
import { Chess } from 'chess.js'
import trades from './trades.json'
import { Board } from './Board'
import { type Prefs } from './players'
import { colorName, read, save, plyOf, type Line } from './game'
import { explain } from './explain'
export function Trade({
  prefs,
  back,
  review,
}: {
  prefs: Prefs
  back: () => void
  review: (line: Line) => void
}) {
  const [i, pick] = useState(() => read<number>('tradeIndex', 0) % trades.length),
    [attempt, play] = useState<number>(),
    [branch, show] = useState(0),
    [more, extend] = useState<string[]>([])
  const [tally, score] = useState(() => read('tradeScore', { correct: 0, total: 0 }))
  const { fen, options } = trades[i],
    b = new Chess(fen),
    side = b.turn()
  const best = Number((options[1].cp - options[0].cp) * (side === 'w' ? 1 : -1) > 0)
  const chosen = options[branch]
  const line = attempt === undefined ? [] : [chosen.uci, chosen.reply, ...more]
  const moves = line.map((uci) => plyOf(b.move(uci)))
  function select(j: number) {
    if (attempt === undefined) {
      const next = { correct: tally.correct + Number(j === best), total: tally.total + 1 }
      score(next)
      save('tradeScore', next)
      play(j)
    }
    show(j)
    extend([])
  }
  return (
    <section className="workbench">
      <div className="row between">
        <button className="link" onClick={back}>
          ‹ Puzzles
        </button>
        <span>
          Correct · {tally.correct} / {tally.total}
        </span>
      </div>
      <h1>Trade or Keep</h1>
      <div className="visionGrid">
        <div>
          <Board
            {...prefs}
            helpers
            bottom={side}
            fen={b.fen()}
            arrows={attempt === undefined ? options.map((o) => o.uci) : undefined}
            last={line.at(-1)}
            move={attempt !== undefined && !b.isGameOver() ? (m) => extend([...more, m]) : undefined}
          />
        </div>
        <div className="labStack">
          <b>
            {i + 1} / {trades.length} · {colorName(side)} to choose
          </b>
          <p>Which move gives you the better position after the reply?</p>
          {options.map(({ uci, cp }, j) => (
            <button
              className="labRow"
              key={j}
              aria-pressed={attempt !== undefined && branch === j}
              onClick={() => select(j)}
            >
              <b>
                {j ? 'Keep' : 'Trade'} · {new Chess(fen).move(uci).san}
              </b>
              <span>
                {attempt !== undefined
                  ? (j === best ? '★ ' : '') + (cp > 0 ? '+' : '') + (cp / 100).toFixed(2)
                  : ''}
              </span>
            </button>
          ))}
          {attempt !== undefined && (
            <>
              <div className="watchReport">
                <strong>
                  {attempt === best ? 'Correct' : 'Better choice · ' + (best ? 'Keep' : 'Trade')}
                </strong>
                <span>{moves.map((m) => m.san).join(' ')}</span>
                <small>{explain(moves[0].fen, chosen.reply)}</small>
              </div>
              <small>
                Stockfish 19 Lite · White evaluation after each choice. Switch lines or move either side to
                explore.
              </small>
              <button
                className="link"
                onClick={() => review({ base: fen, moves, players: { w: 'White', b: 'Black' } })}
              >
                Analyze line →
              </button>
              <button
                className="primary"
                onClick={() => {
                  const next = (i + 1) % trades.length
                  save('tradeIndex', next)
                  pick(next)
                  play(undefined)
                  extend([])
                }}
              >
                Next position
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
