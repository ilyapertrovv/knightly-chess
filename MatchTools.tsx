import { useMemo, useState, useEffect } from 'react'
import { Chess, type Color, type Square, type PieceSymbol } from 'chess.js'
import { read, save, fenAt, pgn, type Line, type Ply, clockName, type Config, clocks } from './game'
import { openingFor } from './openings'
import { Pearl } from './Pearl'
import { Moves } from './controls'
const worth = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
export function Material({ base, moves, side }: { base: string; moves: Ply[]; side: Color }) {
  const result = useMemo(() => {
    const bag: PieceSymbol[] = []
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i]
      if (m.color !== side || !m.san.includes('x')) continue
      const before = new Chess(i ? moves[i - 1].fen : base)
      bag.push(before.get(m.uci.slice(2, 4) as Square)?.type ?? 'p')
    }
    const diff = new Chess(moves.at(-1)?.fen ?? base)
      .board()
      .flat()
      .reduce((n, p) => (p ? n + worth[p.type] * (p.color === side ? 1 : -1) : n), 0)
    return { bag: bag.sort((a, b) => worth[a] - worth[b]), diff }
  }, [base, moves, side])
  return (
    <span className="taken" title={'Captured pieces · ' + result.bag.join(' ')}>
      {result.bag.map((p, i) => (
        <Pearl key={i} type={p} color={side === 'w' ? 'b' : 'w'} />
      ))}
      {result.diff > 0 && <b>+{result.diff}</b>}
    </span>
  )
}
export function CopyTools({ line, idx }: { line: Line; idx: number }) {
  const [message, tell] = useState('')
  async function copy(type: 'FEN' | 'PGN') {
    const value = type === 'FEN' ? fenAt(line, idx) : pgn(line)
    try {
      await navigator.clipboard.writeText(value)
      tell('Copied ' + type)
      setTimeout(() => tell(''), 1700)
    } catch {
      window.prompt('Copy ' + type, value)
    }
  }
  return (
    <div className="row copyTools">
      <button className="link" onClick={() => copy('FEN')}>
        Copy FEN
      </button>
      <button className="link" onClick={() => copy('PGN')}>
        Copy PGN
      </button>
      <small role="status">{message}</small>
    </div>
  )
}
export function PanelInfo({
  line,
  idx,
  set,
  chat,
  lastChat,
  restricted = false,
}: {
  restricted?: boolean
  line: Line
  idx: number
  set: (n: number) => void
  chat?: React.ReactNode
  lastChat?: number
}) {
  const [tab, change] = useState('Moves')
  const [seen,readChat]=useState(0)
  useEffect(()=>{if(tab==='Chat'&&lastChat)readChat(lastChat)},[tab,lastChat])
  useEffect(() => {
    if (!chat) {
      if (tab === 'Chat') change('Moves')
      return
    }
    const show = () => {
      change('Chat')
      save('openChat', false)
    }
    if (read('openChat', false)) show()
    window.addEventListener('openChat', show)
    return () => window.removeEventListener('openChat', show)
  }, [!!chat])
  const entries = line.moves.slice(0, idx).flatMap((m, i) => {
    const op = openingFor([m])
    return op ? [{ op, i }] : []
  })
  return (
    <>
      <div className="segmented">
        {['Moves', 'Info', ...(restricted ? [] : ['Openings']), ...(chat ? ['Chat'] : [])].map((t) => (
          <button aria-pressed={t===tab} className={t === tab ? 'active' : ''} onClick={() => change(t)} key={t}>
            {t}{t==='Chat'&&!!lastChat&&lastChat>seen&&tab!=='Chat'&&<span className="roomUnread" aria-label="Unread message" role="img"/>}
          </button>
        ))}
      </div>
      {tab === 'Moves' ? (
        <Moves line={line} idx={idx} set={set} />
      ) : (
        <div className="matchInfo">
          {tab === 'Chat' ? (
            chat
          ) : tab === 'Info' ? (
            <>
              <b>
                {line.players.w} vs {line.players.b}
              </b>
              <p>
                {idx} of {line.moves.length} plies · {line.result ?? 'In progress'}
              </p>
              {!restricted && <CopyTools line={line} idx={idx} />}
            </>
          ) : restricted ? (
            'Opening details unlock after the game.'
          ) : entries.length ? (
            entries.map(({ op, i }) => (
              <button key={i} onClick={() => set(i + 1)}>
                {op.eco} · {op.name} · {op.ply.san}
              </button>
            ))
          ) : (
            'No named opening yet.'
          )}
        </div>
      )}
    </>
  )
}
export function ModeTabs({ cfg, change }: { cfg: Config; change: (cfg: Config) => void }) {
  return (
    <div className="segmented modeTabs">
      {['Online','vs Bot','Pass & Play'].map((t, i) => (
        <button
          key={t}
          className={(cfg.online ? 0 : cfg.local ? 2 : 1) === i ? 'active' : ''}
          onClick={() =>
            change({
              ...cfg,
              time: cfg.time === 11 ? 6 : cfg.time,
              local: i === 2,
              online: i === 0,
            })
          }
        >
          {t}
        </button>
      ))}
    </div>
  )
}
export function ClockSelect({ cfg, change }: { cfg: Config; change: (cfg: Config) => void }) {
  return (
    <label>
      Time control
      <select value={cfg.time} onChange={(e) => change({ ...cfg, time: +e.target.value })}>
        {clocks.slice(0, 11).map((c, i) => (
          <option key={i} value={i}>
            {clockName(i)} · {c.kind}
          </option>
        ))}
      </select>
    </label>
  )
}
