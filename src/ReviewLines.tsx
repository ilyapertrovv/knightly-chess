import { useMemo, useState } from 'react'
import { Chess, type Color } from 'chess.js'
import { Board } from './Board'
import { Modal, Steps } from './controls'
import { type Eval, whiteScore } from './engine'
import { colorName, type Ply } from './game'
import { explain } from './explain'
import type { Prefs } from './players'

// Every continuation starts at the same position. Only the first played move
// belongs to the game. Everything following it is an engine variation.
export function replayLine(fen: string, moves: string[]) {
  const game = new Chess(fen)
  const frames = []
  for (const uci of moves.slice(0, 12)) {
    if (frames.length && game.isGameOver()) break
    const number = game.moveNumber()
    const move = game.move(uci)
    frames.push({
      fen: move.after, uci: move.lan, san: move.san,
      label: number + (move.color === 'w' ? '. ' : '… ') + move.san,
      note: explain(move.before, move.lan),
    })
  }
  return frames
}

export function ReviewLines({ fen, move, prior, after, prefs, bottom, retry, close }: {
  fen: string; move: Ply; prior: Eval; after: Eval; prefs: Prefs; bottom: Color
  retry: () => void; close: () => void
}) {
  const paths = useMemo(() => [
    replayLine(fen, [move.uci, ...after.pv]),
    replayLine(fen, prior.pv),
  ], [fen, move, prior, after])
  const [path, switchTo] = useState(1)
  const [step, seek] = useState(1)
  const frames = paths[path]
  const frame = frames[step - 1]
  const [revision, restart] = useState(0)
  function jump(to: number) {
    restart(n => n + 1)
    seek(to)
  }
  return <Modal title="Compare lines" close={close}>
    <section className="reviewLines" onKeyDown={e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      e.preventDefault()
      jump(Math.min(frames.length, Math.max(0,step+(e.key==='ArrowLeft'?-1:1))))
    }}>
      <div className="lineChoices">
        {paths.map((line,i)=><button key={i} aria-pressed={path===i} onClick={()=>{
          switchTo(i)
          jump(Math.min(step,line.length))
        }}>
          <small>{i ? 'Best move' : 'Played'} · {whiteScore(i ? prior : after)}</small>
          <b>{line[0].label}</b>
        </button>)}
      </div>
      <div className="retryBoard">
        <Board {...prefs} fen={frame?.fen ?? fen} bottom={bottom} last={frame?.uci} />
      </div>
      <div className="lineNotes" aria-live="polite">
        <small>{step ? frame.label : 'Start'} · {step} / {frames.length}</small>
        <p>{frame?.note ?? colorName(move.color)+' to play. Compare the two first moves.'}</p>
      </div>
      <Steps key={path+'-'+revision} idx={step} set={seek} max={frames.length} />
      <div className="lineChips" aria-label="Continuation">
        {frames.map((m,i)=><button key={i} aria-pressed={step===i+1} onClick={()=>jump(i+1)}>{m.label}</button>)}
      </div>
      <small>Stockfish suggests the replies. Scores favor White when positive.</small>
      <button className="primary" onClick={retry}>Try this position</button>
    </section>
  </Modal>
}
