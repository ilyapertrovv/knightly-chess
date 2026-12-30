import { useEffect, useState } from 'react'
import { Chess, type Color } from 'chess.js'
import { type Grade, Modal } from './controls'
import { type Line, type Match, type Ply, fenAt, plyOf, save, read, colorName } from './game'
import { Board } from './Board'
import { fast } from './engine'
import type { Prefs } from './players'
import { explain } from './explain'
import { clack } from './sound'

export function Retry({
  line,
  i,
  g,
  prefs,
  close,
}: {
  line: Line
  i: number
  g: Grade
  prefs: Prefs
  close: () => void
}) {
  const start = fenAt(line, i),
    side = line.moves[i].color
  const [moves, set] = useState<Ply[]>([]),
    [hint, reveal] = useState(false),
    [message, tell] = useState('')
  const fen = moves.at(-1)?.fen ?? start,
    b = new Chess(fen),
    turn = b.turn() === side
  useEffect(() => {
    if (turn || b.isGameOver()) return
    const ac = new AbortController()
    fast
      .search(fen, { depth: 13, ms: 550 }, ac.signal)
      .then((r) => {
        if (!ac.signal.aborted) set([...moves, plyOf(b.move(r.best))])
      })
      .catch(() => {
        if (!ac.signal.aborted) tell('Reply unavailable. Reset to try again.')
      })
    return () => ac.abort()
  }, [moves])
  return (
    <Modal title={`Retry ${line.moves[i].num}${side === 'w' ? '.' : '…'} ${line.moves[i].san}`} close={close}>
      <div className="retryBoard">
        <Board
          {...prefs}
          fen={fen}
          bottom={side}
          last={moves.at(-1)?.uci}
          arrow={!moves.length && hint ? g.uci : undefined}
          move={
            turn && !b.isGameOver()
              ? (uci) => {
                  if (!moves.length && uci !== g.uci) {
                    void clack('error')
                    tell('Try another move. Look for the strongest continuation.')
                    return
                  }
                  tell(!moves.length ? 'You found it. ' + explain(start, uci) : '')
                  set([...moves, plyOf(b.move(uci))])
                }
              : undefined
          }
        />
      </div>
      <p>
        {message}{' '}
        {b.isGameOver()
          ? b.isCheckmate()
            ? 'Checkmate.'
            : 'Draw.'
          : turn
            ? colorName(side) + ' to play.'
            : 'Stockfish is replying…'}
      </p>
      <div className="actions">
        <button
          onClick={() => {
            set([])
            tell('')
            reveal(false)
          }}
        >
          Reset
        </button>
        <button disabled={!!moves.length} onClick={() => reveal(!hint)}>
          {hint ? 'Best · ' + g.best : 'Hint'}
        </button>
        <button className="primary" onClick={close}>
          Done
        </button>
      </div>
    </Modal>
  )
}
export type Report = {
  middle:number|null
  counts:Record<string,number>
  grades:Record<string,number>
  accuracy: number
  opening: number | null
  tactics: number | null
  strategy: number | null
  endgame: number | null
}
export function reportFor(line: Line, grades: (Grade | undefined)[], side: Color): Report | undefined {
  const turns = grades.flatMap((g, i) => {
    const m = line.moves[i]
    if (!g || !m || m.color !== side) return []
    const end = (m.fen.split(' ')[0].match(/[qrnb]/gi)?.length ?? 0) <= 4
    return [
      {
        value: g.accuracy,
        name:g.name,
        middle:i>=20&&!end,
        opening: i < 20 && !end,
        tactics: /[x+#]/.test(m.san + g.best),
        strategy: i >= 20 && !end && !/[x+#]/.test(m.san + g.best),
        endgame: end,
      },
    ]
  })
  if (!turns.length) return
  function avg(k?: 'middle' | 'opening' | 'tactics' | 'strategy' | 'endgame') {
    const group = turns.filter((t) => !k || t[k])
    return group.length ? Math.round(group.reduce((s, t) => s + t.value, 0) / group.length) : null
  }
  const accuracy = avg()!
  return {
    accuracy,
    middle:avg('middle'),
    counts:Object.fromEntries((['opening','middle','endgame','tactics','strategy'] as const).map(k=>[k,turns.filter(t=>t[k]).length])),
    grades:Object.fromEntries([...new Set(turns.map(t=>t.name))].map(k=>[k,turns.filter(t=>t.name===k).length])),
    opening: avg('opening'),
    tactics: avg('tactics'),
    strategy: avg('strategy'),
    endgame: avg('endgame'),
  }
}
export function Breakdown({ line, grades }: { line: Line; grades: (Grade | undefined)[] }) {
  const reports = (['w', 'b'] as const).map((c) => reportFor(line, grades, c))
  return (
    <>
      <div className="counts">
        {(['accuracy', 'opening', 'tactics', 'strategy', 'endgame'] as const).map((k, i) => {
          const show = (r?: Report) => (r?.[k] == null ? '—' : r[k] + '%')
          return (
            <div key={k}>
              <b>{show(reports[0])}</b>
              <span>{['Accuracy', 'Opening', 'Tactics', 'Strategy', 'Endgame'][i]}</span>
              <b>{show(reports[1])}</b>
            </div>
          )
        })}
      </div>
      <p>
        Accuracy measures the moves in this game. A single game cannot establish Elo. Tactics include checks
        and captures. Strategy covers quiet middlegame moves.
      </p>
    </>
  )
}
export function Trends({ games }: { games: Match[] }) {
  const rows = games
    .flatMap((g) => {
      const r = read<Report | null>('report-' + g.id, null)
      return r ? [r] : []
    })
    .reverse()
  return (
    <>
      <h3>Reviewed games · {rows.length}</h3>
      {rows.length ? (
        (['accuracy', 'strategy', 'opening', 'tactics'] as const).map((k) => (
          <div key={k} className="trend">
            <span>{k}</span>
            <div>
              {rows.map((r, i) => (
                <i key={i} title={String(r[k] ?? 'No sample')} style={{ height: (r[k] ?? 0) + '%' }} />
              ))}
            </div>
            <b>
              {rows.at(-1)?.[k] ?? '—'}
              {rows.at(-1)?.[k] != null ? '%' : ''}
            </b>
          </div>
        ))
      ) : (
        <p>Open a finished game in Analysis and let the review finish to see your trends.</p>
      )}
    </>
  )
}
