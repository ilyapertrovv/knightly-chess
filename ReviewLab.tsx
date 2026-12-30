import { isIssue } from './insights'
import { useEffect, useState } from 'react'
import { Chess } from 'chess.js'
import { type Grade, Modal } from './controls'
import { type Line, fenAt, colorName, save, read } from './game'
import { type Eval, fast, whiteScore } from './engine'
import { Board } from './Board'
import type { Prefs } from './players'
import { explain } from './explain'

type Props = {
  line: Line
  grades: (Grade | undefined)[]
  scores: (Eval | undefined)[]
  idx: number
  prefs: Prefs
  go: (i: number) => void
  close: () => void
}
export function ReviewLab({ line, grades, scores, idx, prefs, go, close }: Props) {
  const [pos, seek] = useState(idx),
    [tab, open] = useState('Key moments')
  const start = fenAt(line, pos),
    actual = line.moves[pos],
    played = line.moves[pos - 1],
    best = scores[pos]?.pv[0]
  const ranked = grades
    .flatMap((g, i) => (g && isIssue(g) ? [{ g, i }] : []))
    .sort((a, b) => b.g.loss - a.g.loss)
  const sacrifice = grades.flatMap((g, i) => (g?.name === 'Brilliant' ? [{ g, i }] : []))
  const choices = tab === 'Brilliant moves' ? sacrifice : ranked
  return (
    <Modal title="Advanced analysis" close={close}>
      <div className="advanced">
        <div className="variation">
          {['Key moments', 'Brilliant moves', 'What if?', 'Find the Punishment'].map(
            (t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => open(t)}>
                {t}
              </button>
            ),
          )}
        </div>
        <div className="row between">
          <button className="smallBtn" disabled={!pos} onClick={() => seek(pos - 1)}>
            ‹
          </button>
          <b>
            {played
              ? 'After ' + played.num + (played.color === 'w' ? '. ' : '… ') + played.san
              : 'Starting position'}
          </b>
          <button className="smallBtn" disabled={pos === line.moves.length} onClick={() => seek(pos + 1)}>
            ›
          </button>
        </div>
        {tab === 'What if?' || tab === 'Find the Punishment' ? (
          <Branch
            key={tab + pos}
            {...{ prefs, start, actual, best, line, pos }}
            punish={tab === 'Find the Punishment'}
            pv={scores[pos]?.pv ?? []}
          />
        ) : (
          <>
            <p>
              {tab === 'Key moments'
                ? 'Largest drops in estimated winning chances, in percentage points. Try the best reply from either side.'
                : 'Possible sound sacrifices. Stockfish preferred the move and evaluated the resulting position as roughly equal or better for the player.'}
            </p>
            {!choices.length && (
              <p>{grades.includes(undefined) ? 'Analyzing moves…' : 'No matching moves in this game.'}</p>
            )}
            {choices.map(({ g, i }) => {
              const m = line.moves[i],
                missed = (grades[i + 1]?.loss ?? 0) >= 5
              return (
                <div key={i} className="moment">
                  <button
                    className="labRow"
                    onClick={() => {
                      go(i + 1)
                      close()
                    }}
                  >
                    <b style={{ color: g.color }}>
                      {m.num}
                      {m.color === 'w' ? '. ' : '… '}
                      {m.san} {g.label} · {g.name}
                    </b>
                    <span>
                      White evaluation {whiteScore(scores[i]!)} → {whiteScore(scores[i + 1]!)}
                    </span>
                    <span>
                      {g.loss >= 0.05
                        ? '−' +
                          g.loss.toFixed(1) +
                          ' pts · Better ' +
                          g.best +
                          (missed ? ' · Reply missed' : '')
                        : explain(fenAt(line, i), g.uci)}
                    </span>
                  </button>
                  {g.loss > 0 && scores[i + 1]?.pv[0] && (
                    <button
                      className="smallBtn"
                      onClick={() => {
                        seek(i + 1)
                        open('Find the Punishment')
                      }}
                    >
                      Try reply
                    </button>
                  )}
                </div>
              )
            })}
          </>
        )}
      </div>
    </Modal>
  )
}
function Branch({
  prefs,
  start,
  actual,
  best,
  punish,
  pv,
  line,
  pos,
}: {
  prefs: Prefs
  start: string
  actual?: Line['moves'][number]
  best?: string
  punish: boolean
  pv: string[]
  line: Line
  pos: number
}) {
  const [moves, set] = useState<string[]>([]),
    [message, tell] = useState(''),
    [score, update] = useState(''),
    [hint, reveal] = useState(false)
  const b = new Chess(start),
    side = b.turn(),
    played = moves.map((m) => b.move(m)),
    fen = b.fen(),
    end = b.isGameOver()
  const replying = punish && !end && b.turn() !== side
  useEffect(() => {
    if (!moves.length || end) return
    const ac = new AbortController()
    update(replying ? 'Opponent is replying…' : 'Evaluating…')
    fast
      .search(fen, { depth: 13, ms: 300 }, ac.signal)
      .then((r) => {
        if (ac.signal.aborted) return
        if (replying) {
          set((current) => [...current, r.best])
          return
        }
        update(
          'White evaluation · ' + whiteScore(r.lines[0]) + ' · Best ' + new Chess(fen).move(r.best).san,
        )
      })
      .catch(() => {
        if (!ac.signal.aborted)
          update(replying ? 'Reply unavailable. Undo and try again.' : 'Evaluation unavailable')
      })
    return () => ac.abort()
  }, [fen, replying])
  const locked = punish && !moves.length
  const uci = best && new Chess(start).move(best)
  function play(move: string) {
    if (locked && move !== best) return tell('Try a stronger reply, or reveal the engine line.')
    tell('')
    set([...moves, move])
  }
  const full = [...line.moves.slice(0, pos).map((m) => m.san), ...played.map((m) => m.san)]
  function keep(as: 'w' | 'b') {
    const c = new Chess()
    full.forEach((m) => c.move(m))
    const key = 'custom-' + as
    const value = c.history().join(' ')
    tell(
      save(key, [...new Set([value, ...read<string[]>(key, [])])])
        ? 'Saved in Openings for ' + colorName(as) + '.'
        : 'Storage unavailable.',
    )
  }
  return (
    <div className="visionGrid">
      <div>
        <Board
          {...prefs}
          helpers
          bottom={side}
          fen={fen}
          last={moves.at(-1) ?? line.moves[pos - 1]?.uci}
          arrow={locked && hint ? best : undefined}
          move={end || replying || (locked && !best) ? undefined : play}
        />
      </div>
      <div className="labStack">
        <b>{end ? (b.isCheckmate() ? 'Checkmate' : 'Draw') : colorName(b.turn()) + ' to move'}</b>
        {locked ? (
          <>
            <p>
              {best
                ? 'Find Stockfish’s best reply. The game continuation is hidden.'
                : 'No reply available yet. Select a reviewed position with legal moves.'}
            </p>
            <button className="smallBtn" disabled={!best} onClick={() => reveal(true)}>
              Hint
            </button>
            <button className="primary" disabled={!best} onClick={() => best && play(best)}>
              Reveal reply
            </button>
          </>
        ) : (
          <>
            <p>
              {actual ? 'Played in game · ' + actual.san : 'End of original line'}
              {punish && uci
                ? ' · Best reply ' + uci.san + '. ' + explain(start, uci.lan)
                : ' · Move either side to explore a variation. Your game stays intact.'}
            </p>
            {punish && (
              <div className="variation">
                {pv.slice(0, 6).map((m, i) => {
                  const c = new Chess(start)
                  let san = ''
                  for (const u of pv.slice(0, i + 1)) san = c.move(u).san
                  return (
                    <button key={i} onClick={() => set(pv.slice(0, i + 1))}>
                      {san}
                    </button>
                  )
                })}
              </div>
            )}
            <strong>{played.map((m) => m.san).join(' ')}</strong>
            {moves.length > 0 && !end && <span>{score}</span>}
            <div className="row">
              <button
                className="smallBtn"
                disabled={!moves.length}
                onClick={() => set(moves.slice(0, punish && moves.length % 2 === 0 ? -2 : -1))}
              >
                Undo
              </button>
              <button
                className="smallBtn"
                onClick={() => {
                  set([])
                  tell('')
                  reveal(false)
                }}
              >
                Reset
              </button>
            </div>
            {full.length > 0 && line.base === new Chess().fen() && (
              <div>
                <p>Save to repertoire</p>
                <div className="row">
                  {(['w', 'b'] as const).map((as) => (
                    <button className="smallBtn" key={as} onClick={() => keep(as)}>
                      {colorName(as)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
        {message && <p>{message}</p>}
      </div>
    </div>
  )
}
