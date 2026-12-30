import { useEffect, useRef, useState } from 'react'
import { defaults, fenAt, type Line } from './game'
import { suggestions } from './engine'

type Pick = {
  index: number
  rank: number
  best: string
  share: string
  forced: boolean
}
export async function checkPredictions(
  line: Line,
  elo: number,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  const rows: Pick[] = []
  for (const [i, move] of line.moves.entries()) {
    const history = Array.from({ length: Math.min(i, 7) }, (_, j) =>
      fenAt(line, Math.max(0, i - 7) + j),
    )
    const picks = await suggestions(
      { ...defaults, mode: 'maia', maia: elo },
      fenAt(line, i),
      history,
      signal,
    )
    if (signal.aborted) throw new Error('Cancelled')
    rows.push({
      index: i,
      rank: picks.findIndex((p) => p.uci === move.uci) + 1,
      best: picks[0].san,
      share: picks[0].detail,
      forced:
        picks.length === 1 && new Chess(fenAt(line, i)).moves().length === 1,
    })
    progress(i + 1)
  }
  return rows
}
import { Chess } from 'chess.js'
export function MaiaCheck({
  line,
  go,
}: {
  line: Line
  go: (i: number) => void
}) {
  const [elo, choose] = useState(1500),
    [side, filter] = useState('all')
  const [rows, result] = useState<Pick[]>(),
    [done, progress] = useState<number>(),
    [error, fail] = useState(false)
  const task = useRef<AbortController | null>(null)
  useEffect(() => () => task.current?.abort(), [line])
  async function run() {
    if (done != null) {
      task.current?.abort()
      progress(undefined)
      return
    }
    const ac = new AbortController()
    task.current = ac
    progress(0)
    fail(false)
    try {
      const data = await checkPredictions(line, elo, ac.signal, progress)
      if (!ac.signal.aborted) result(data)
    } catch {
      if (!ac.signal.aborted) fail(true)
    } finally {
      if (!ac.signal.aborted) progress(undefined)
    }
  }
  const selected =
    rows?.filter((r) => side === 'all' || line.moves[r.index].color === side) ??
    []
  const choices = selected.filter((r) => !r.forced)
  function rate(limit: number) {
    const n = choices.filter((r) => r.rank > 0 && r.rank <= limit).length
    return choices.length
      ? n +
          '/' +
          choices.length +
          ' · ' +
          Math.round((100 * n) / choices.length) +
          '%'
      : '—'
  }
  return (
    <section className="maiaCheck">
      <h3>Maia prediction check</h3>
      <small>
        Compare the moves played with Maia’s predictions at the same Elo for
        both players. This does not estimate your rating.
      </small>
      <div className="checkTools">
        <select
          aria-label="Maia test Elo"
          disabled={done != null}
          value={elo}
          onChange={(e) => {
            choose(+e.target.value)
            result(undefined)
            fail(false)
          }}
        >
          {[800, 1200, 1500, 2000, 2600].map((v) => (
            <option key={v} value={v}>
              {v} Elo
            </option>
          ))}
        </select>
        {rows ? (
          <select
            aria-label="Prediction side"
            value={side}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="all">Both sides</option>
            <option value="w">White</option>
            <option value="b">Black</option>
          </select>
        ) : (
          <button className="smallBtn" onClick={run}>
            {done == null
              ? 'Check predictions'
              : 'Stop · ' + done + '/' + line.moves.length}
          </button>
        )}
      </div>
      {error && (
        <p role="alert">
          Maia could not finish. Check the model is available and try again.
        </p>
      )}
      {rows && (
        <>
          <div className="checkTools">
            <b>First choice {rate(1)}</b>
            <b>Top five {rate(5)}</b>
          </div>
          <small>
            {selected.length - choices.length} forced moves excluded. Select a
            move to review it.
          </small>
          <div className="pickHistory">
            {choices.map((r) => {
              const m = line.moves[r.index]
              return (
                <button key={r.index} onClick={() => go(r.index + 1)}>
                  <strong>
                    {m.num}
                    {m.color === 'w' ? '. ' : '… '}
                    {m.san}
                  </strong>
                  <span>
                    Maia {r.best} · {r.share}
                  </span>
                  <b>{r.rank ? '#' + r.rank : '>5'}</b>
                </button>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}
