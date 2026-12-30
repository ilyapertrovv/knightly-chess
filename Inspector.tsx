import { useEffect, useMemo, useState } from 'react'
import { Chess, SQUARES, type Color } from 'chess.js'
import { Board } from './Board'
import { Modal, Steps, type Grade } from './controls'
import { fast, suggestions, scoreFor, whiteScore, type Eval, type Candidate } from './engine'
import { colorName, type Config, type Line, other } from './game'
import { explain } from './explain'
import type { Prefs } from './players'
const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
function dangers(fen: string) {
  const b = new Chess(fen)
  const notes: string[] = []
  for (const s of SQUARES) {
    const p = b.get(s)
    if (!p) continue
    const attacks = b.attackers(s, other(p.color))
    if (!attacks.length) continue
    if (p.type === 'k') notes.push(colorName(p.color) + ' is in check from ' + attacks.join(', ') + '.')
    else if (!b.isAttacked(s, p.color))
      notes.push(
        colorName(p.color) +
          '’s ' +
          names[p.type] +
          ' on ' +
          s +
          ' is attacked from ' +
          attacks.join(', ') +
          ' and undefended.',
      )
  }
  if (!b.isGameOver()) {
    const mate = b.moves().find((m) => m.endsWith('#'))
    if (mate) notes.unshift(colorName(b.turn()) + ' can mate with ' + mate + '.')
    if (!b.isCheck()) {
      b.move('--')
      const danger = b.moves().find((m) => m.endsWith('#'))
      if (danger)
        notes.unshift('Watch for ' + danger + ' if ' + colorName(other(b.turn())) + ' ignores the threat.')
    }
  }
  return notes
}
type Props = {
  fen: string
  bottom: Color
  prefs: Prefs
  cfg: Config
  close: () => void
  line: Line
  grades: (Grade | undefined)[]
}
export function Inspector({ fen, bottom, prefs, cfg, close, line, grades }: Props) {
  const [depth, level] = useState(13),
    [choice, tryMove] = useState(''),
    [step, seek] = useState(0)
  const [engine, report] = useState<Eval>(),
    [human, predict] = useState<Candidate>(),
    [test, result] = useState<Eval>(),
    [error, fail] = useState('')
  const [unavailable, missing] = useState(false)
  const legal = useMemo(() => new Chess(fen).moves({ verbose: true }), [fen])
  const notes = useMemo(() => dangers(fen), [fen])
  useEffect(() => {
    const ac = new AbortController()
    if (!scoreFor(new Chess(fen)))
      suggestions({ ...cfg, mode: 'maia' }, fen, [], ac.signal)
        .then((r) => {
          if (!ac.signal.aborted) predict(r[0])
        })
        .catch(() => {
          if (!ac.signal.aborted) missing(true)
        })
    return () => ac.abort()
  }, [fen, cfg])
  useEffect(() => {
    const ac = new AbortController()
    fail('')
    report(undefined)
    result(undefined)
    seek(0)
    async function evaluate() {
      const analyze = async (s: string) =>
        scoreFor(new Chess(s)) ??
        (await fast.search(s, { depth, ms: depth === 17 ? 3500 : 1300 }, ac.signal)).lines[0]
      const best = await analyze(fen)
      if (ac.signal.aborted) return
      report(best)
      if (choice) {
        const after = new Chess(fen).move(choice)
        const ev = await analyze(after.after)
        if (!ac.signal.aborted) result(ev)
      }
    }
    evaluate().catch(() => {
      if (!ac.signal.aborted) fail('Search stopped. Change depth to try again.')
    })
    return () => ac.abort()
  }, [fen, depth, choice])
  const pv = useMemo(() => {
    const board = new Chess(fen)
    const seq = choice ? [choice, ...(test?.pv ?? [])] : (engine?.pv ?? [])
    return seq.slice(0, 10).map((m) => board.move(m))
  }, [choice, test, engine, fen])
  const shown = pv[step - 1],
    next = pv[step]
  const best = engine?.pv[0] ? new Chess(fen).move(engine.pv[0]).san : undefined
  return (
    <Modal title="Position coach" close={close}>
      <div className="coachGrid">
        <div>
          <Board {...prefs} bottom={bottom} fen={shown?.after ?? fen} last={shown?.lan} arrow={next?.lan} />
          <Steps idx={step} max={pv.length} set={seek} />
          <p>{next ? explain(next.before, next.lan) : 'End of line'}</p>
        </div>
        <div className="coachDetails">
          <div className="row between">
            <b>Stockfish 19 Lite</b>
            <select aria-label="Search depth" value={depth} onChange={(e) => level(+e.target.value)}>
              {[9, 13, 17].map((n) => (
                <option key={n} value={n}>
                  Depth {n}
                </option>
              ))}
            </select>
          </div>
          <p>
            {error ||
              (engine
                ? (best ?? 'Game over') +
                  ' · ' +
                  whiteScore(engine) +
                  (engine.depth ? ' · Depth reached ' + engine.depth : '')
                : 'Searching…')}
          </p>
          {best && (
            <>
              <b>Maia 3 · {cfg.maia} Elo</b>
              <p>
                {human
                  ? human.san + ' · ' + human.detail + ' predicted frequency'
                  : unavailable
                    ? 'Unavailable'
                    : 'Loading…'}
              </p>
              <label>
                Why not this move?
                <select
                  value={choice}
                  onChange={(e) => {
                    seek(0)
                    result(undefined)
                    tryMove(e.target.value)
                  }}
                >
                  <option value="">Best continuation</option>
                  {legal.map((m) => (
                    <option key={m.lan} value={m.lan}>
                      {m.san}
                    </option>
                  ))}
                </select>
              </label>
              {choice && test && (
                <p>
                  White’s evaluation changes from {whiteScore(engine!)} to {whiteScore(test)}.{' '}
                  {pv[1] ? 'The reply ' + explain(pv[1].before, pv[1].lan) : ''}
                </p>
              )}
              <div className="sequence">
                {pv.map((m, i) => (
                  <button key={i} className={step === i + 1 ? 'current' : ''} onClick={() => seek(i + 1)}>
                    {m.san}
                  </button>
                ))}
              </div>
            </>
          )}
          <b>Threats at the starting position</b>
          {notes.length ? (
            notes.map((note) => <p key={note}>{note}</p>)
          ) : (
            <p>No immediate mate or undefended piece under attack detected.</p>
          )}
          <b>Recorded game accuracy</b>
          {['Opening', 'Middlegame', 'Endgame'].map((name, i) => {
            const group = grades.flatMap((g, j) => {
              if (!g) return []
              const pieces = line.moves[j].fen.split(' ')[0].match(/[qrnb]/gi)?.length ?? 0
              return (pieces <= 4 ? 2 : j < 20 ? 0 : 1) === i ? [g.accuracy] : []
            })
            return (
              <div className="row between" key={i}>
                {name}
                <span>
                  {group.length ? (group.reduce((a, b) => a + b, 0) / group.length).toFixed(1) + '%' : '—'}
                </span>
              </div>
            )
          })}
          <p>
            Both sides combined. Opening covers the first ten moves. Endgame begins with four or fewer
            non-pawn pieces besides kings.
          </p>
        </div>
      </div>
    </Modal>
  )
}
