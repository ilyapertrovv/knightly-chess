import { useEffect, useState } from 'react'
import { choose } from './engine'
import { defaults, empty, fenAt, opponent, plyOf, rating, read, save, toChess, type Line } from './game'
import { preset, roster } from './roster'
import { Board } from './Board'
import { Steps } from './controls'
import type { Prefs } from './players'
export function blindPair() {
  const start = Math.floor(Math.random() * 14)
  const pair = [preset(defaults, roster[start].style), preset(defaults, roster[start + 10].style)]
  return Math.random() < 0.5 ? pair : pair.reverse()
}
export function Blind({
  prefs,
  back,
  review,
}: {
  prefs: Prefs
  back: () => void
  review: (line: Line) => void
}) {
  const [bots, draw] = useState(blindPair),
    [line, set] = useState(empty),
    [idx, seek] = useState(0)
  const [answer, guess] = useState<number>(),
    [running, run] = useState(false),
    [error, fail] = useState(false)
  const [score, track] = useState(() => read('blindResults', { won: 0, total: 0 }))
  const n = line.moves.length,
    complete = n >= 24 || toChess(line).isGameOver(),
    higher = Number(rating(bots[0])) > Number(rating(bots[1])) ? 0 : 1
  useEffect(() => {
    if (!running || complete || answer !== undefined) return
    const ac = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const move = await choose(bots[n % 2], line, ac.signal, 400, true)
        if (ac.signal.aborted) return
        const next = plyOf(toChess(line).move(move))
        set({ ...line, moves: [...line.moves, next] })
        seek(n + 1)
      } catch {
        if (!ac.signal.aborted) {
          fail(true)
          run(false)
        }
      }
    }, 480)
    return () => {
      clearTimeout(timer)
      ac.abort()
    }
  }, [running, line, answer])
  const label = (i: number) => opponent(bots[i]) + ' · ' + rating(bots[i])
  return (
    <section className="workbench">
      <div className="row between">
        <button className="link" onClick={back}>
          ‹ Learn
        </button>
        <span>
          Correct · {score.won} / {score.total}
        </span>
      </div>
      <h1>Bot Blind Test</h1>
      <div className="visionGrid">
        <div>
          <Board {...prefs} fen={fenAt(line, idx)} bottom="w" last={line.moves[idx - 1]?.uci} />
        </div>
        <div className="labStack">
          <b>White vs Black · {idx} / 24 half-moves</b>
          <p>
            Watch two hidden personalities. Which has the higher target Elo? You can guess after six moves
            each.
          </p>
          <small>
            {line.moves
              .slice(0, idx)
              .slice(-12)
              .map((m) => m.san)
              .join(' ')}
          </small>
          {(!running || complete) && <Steps idx={idx} max={n} set={seek} />}
          {answer === undefined ? (
            <>
              {!complete && (
                <button
                  className="primary"
                  onClick={() => {
                    fail(false)
                    seek(n)
                    run(!running)
                  }}
                >
                  {error ? 'Retry engine' : running ? 'Pause' : n ? 'Continue' : 'Start blind test'}
                </button>
              )}
              <div className="actions">
                {['White', 'Black'].map((v, i) => (
                  <button
                    className="smallBtn"
                    key={v}
                    disabled={!complete && n < 12}
                    onClick={() => {
                      const result = { won: score.won + Number(i === higher), total: score.total + 1 }
                      track(result)
                      save('blindResults', result)
                      run(false)
                      guess(i)
                    }}
                  >
                    {v} is higher
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="watchReport">
                <strong>
                  {answer === higher ? 'Correct' : 'Higher target · ' + (higher ? 'Black' : 'White')}
                </strong>
                <span>White · {label(0)}</span>
                <span>Black · {label(1)}</span>
              </div>
              <button
                className="link"
                onClick={() => review({ ...line, players: { w: label(0), b: label(1) } })}
              >
                Analyze moves →
              </button>
              <button
                className="primary"
                onClick={() => {
                  set(empty())
                  seek(0)
                  guess(undefined)
                  draw(blindPair())
                  run(true)
                }}
              >
                Next pair
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
