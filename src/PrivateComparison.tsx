import { useEffect, useState } from 'react'
import { Chess } from 'chess.js'
import { LockKeyhole } from 'lucide-react'
import { botPicks, positionFor } from './ArenaPicks'
import { type Candidate } from './engine'
import { defaults, type Line, read, save } from './game'
import { explain } from './explain'
declare const __LIGHT__: boolean

export function PrivateComparison({
  line,
  idx,
  play,
}: {
  line: Line
  idx: number
  play?: (move: string) => void
}) {
  const [elo, set] = useState(() => read('compareElo', [1500, 2200]))
  const [retry, again] = useState(0)
  const [rows, update] = useState<(Candidate | null | undefined)[]>([])
  const [selected, select] = useState(0)
  const { fen } = positionFor(line, idx)
  const board = new Chess(fen)
  const done = board.isGameOver()
  useEffect(() => {
    const ac = new AbortController()
    update([])
    select(0)
    if (done) return
    const timer = setTimeout(async () => {
      const { prior } = positionFor(line, idx)
      for (const [i, mode] of (['maia', 'rated', 'max'] as const).entries()) {
        if (ac.signal.aborted) return
        let pick: Candidate | null = null
        try {
          const data = await botPicks(
            { ...defaults, mode, maia: elo[0], rated: elo[1] },
            fen,
            prior,
            ac.signal,
          )
          pick = data[0] ?? null
        } catch {}
        if (!ac.signal.aborted) update((old) => [...old, pick])
      }
    }, 180)
    return () => {
      ac.abort()
      clearTimeout(timer)
    }
  }, [line, idx, elo, retry, done])
  const current = rows[selected]
  return (
    <div className="trio">
      <div className="trioHeader">
        <LockKeyhole size={15} /> Private comparison · {board.turn() === 'w' ? 'White' : 'Black'} to move
      </div>
      {done ? (
        <p>Game over</p>
      ) : (
        <>
          {['Maia 3', 'Stockfish Elo', __LIGHT__ ? 'Stockfish Lite' : 'Stockfish Max'].map((name, i) => {
            const pick = rows[i]
            return (
              <div className="trioRow" key={name}>
                <div>
                  <strong>{name}</strong>
                  <small>{['Human probability', 'Rating-limited pick', 'Unrestricted search'][i]}</small>
                </div>
                {i === 2 ? (
                  <span>No limit</span>
                ) : (
                  <select
                    value={elo[i]}
                    aria-label={name + ' rating'}
                    onChange={(e) => {
                      const next = elo.slice()
                      next[i] = Number(e.target.value)
                      save('compareElo', next)
                      update([])
                      set(next)
                    }}
                  >
                    {(i
                      ? [1320, ...Array.from({ length: 18 }, (_, k) => 1400 + k * 100), 3190]
                      : Array.from({ length: 37 }, (_, k) => 800 + k * 50)
                    ).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                )}
                {pick === null ? (
                  <button onClick={() => again(retry + 1)}>Retry</button>
                ) : (
                  <button
                    className="trioPick"
                    aria-pressed={selected === i}
                    disabled={!pick}
                    onClick={() => select(i)}
                  >
                    {pick?.san ?? '…'}
                    <small>{i === 0 ? pick?.detail : i === 1 ? 'Elo pick' : pick?.detail}</small>
                  </button>
                )}
              </div>
            )
          })}
          {current && (
            <>
              <p>{explain(fen, current.uci)}</p>
              <button className="primary" disabled={!play} onClick={() => play?.(current.uci)}>
                Play {current.san} on board
              </button>
            </>
          )}
          <small>
            Maia shows the most likely choice. Its game replies vary. Engine scores are from White’s side.
            Matching moves can happen naturally.
          </small>
        </>
      )}
    </div>
  )
}
