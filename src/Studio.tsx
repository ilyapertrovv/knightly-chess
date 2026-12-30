import { useEffect, useMemo, useState } from 'react'
import { Chess, DEFAULT_POSITION, type Move } from 'chess.js'
import { Board } from './Board'
import { read, save, fenAt, defaults, type Match } from './game'
import { fast, suggestions } from './engine'
import type { Prefs } from './players'
import drills from './drills.json'

export const toolsList = [
  'Play your twin',
  'Alternative timeline',
  'Guess the grandmaster',
  'Pressure simulator',
  'Opening repertoire',
  'Mistake memory',
] as const
export type Tool = (typeof toolsList)[number]
export const masters = [
  [
    'Garry Kasparov',
    'Topalov · Wijk aan Zee 1999',
    'e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2 c6 f3 b5 Nge2 Nbd7 Bh6 Bxh6 Qxh6 Bb7',
  ],
  [
    'Bobby Fischer',
    'Spassky · Reykjavík 1972, game 6',
    'c4 e6 Nf3 d5 d4 Nf6 Nc3 Be7 Bg5 O-O e3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7',
  ],
  [
    'Magnus Carlsen',
    'Anand · Chennai 2013, game 5',
    'c4 e6 d4 d5 Nc3 c6 e4 dxe4 Nxe4 Bb4+ Nc3 c5 a3 Ba5 Nf3 Nf6 Be3 Nc6',
  ],
  [
    'Anatoly Karpov',
    'Kasparov · Moscow 1985, game 16',
    'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nb5 d6 c4 Nf6 N1c3 a6 Na3 d5 cxd5 exd5',
  ],
]
function sequence(input: string, base = DEFAULT_POSITION) {
  const board = new Chess(base)
  return input
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((m) => board.move(m))
}
function award(name: string) {
  const list = read<string[]>('achievements', [])
  if (!list.includes(name)) save('achievements', [...list, name])
}
const signature = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
const habit = (m: Move) => [m.piece, !!m.captured, m.san.includes('+'), m.to[0], m.to[1]]
export function learn(games: Match[]) {
  const map = new Map<string, string[]>(),
    freq = new Map<string, number>()
  let count = 0
  for (const game of games.filter((g) => !g.config.local).slice(0, 20)) {
    for (const [i, move] of game.moves.entries()) {
      if (move.color !== game.side) continue
      const fen = fenAt(game, i),
        key = signature(fen)
      map.set(key, [...(map.get(key) || []), move.uci])
      const tag = [
        move.san.replace(/[^A-Z]/g, '')[0]?.toLowerCase() ?? 'p',
        move.san.includes('x'),
        move.san.includes('+'),
        ...move.uci.slice(2, 4),
      ]
      if (move.san.startsWith('O')) tag[0] = 'k'
      tag.forEach((x, j) => {
        const k = j + ':' + x
        freq.set(k, (freq.get(k) ?? 0) + 1)
      })
      count++
    }
  }
  return {
    count,
    map,
    score: (m: Move) =>
      habit(m).reduce<number>((s, x, j) => s + (freq.get(j + ':' + x) ?? 0) / Math.max(1, count), 0),
  }
}
export function Studio({ mode, prefs, games }: { mode: Tool; prefs: Prefs; games: Match[] }) {
  const twin = mode === toolsList[0],
    timeline = mode === toolsList[1],
    quiz = mode === toolsList[2],
    pressure = mode === toolsList[3],
    book = mode === toolsList[4],
    memory = mode === toolsList[5]
  const [step, setStep] = useState(0),
    [index, pick] = useState(0),
    [played, set] = useState<string[]>([]),
    [note, tell] = useState(''),
    [guess, answer] = useState(''),
    [speed, time] = useState(15),
    [until, start] = useState(0),
    [remaining, tick] = useState(0)
  const [lines, store] = useState(() =>
    read<string[]>('lines', ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6', 'd4 d5 c4 e6 Nc3 Nf6']),
  )
  const [text, type] = useState(''),
    [black, flip] = useState(false),
    [hint, reveal] = useState(false),
    [retry, again] = useState(0)
  const [order] = useState(() => Math.floor(Math.random() * masters.length))
  const master = masters[(order + index) % masters.length]
  const mistakes = read<{ fen: string; answer: string; played: string; loss: number }[]>('memory', [])
  const game = games[index],
    q = drills[index % drills.length],
    item = mistakes[index]
  const base =
    timeline && game
      ? fenAt(game, step)
      : memory && item
        ? item.fen
        : pressure
          ? new Chess(q.fen).move(q.moves[0]).after
          : DEFAULT_POSITION
  const target = quiz
    ? master[2]
    : book
      ? lines[index] || ''
      : memory
        ? item?.answer || ''
        : pressure
          ? q.moves.slice(1).join(' ')
          : ''
  const goal = useMemo(() => sequence(target, base), [target, base])
  const profile = useMemo(() => learn(twin ? games : []), [games, twin])
  const b = new Chess(base)
  const path = quiz ? goal.slice(0, step).map((m) => m.lan) : played
  path.forEach((m) => b.move(m))
  const side = (book || twin) && black ? 'b' : new Chess(base).turn()
  const done = (book || memory || pressure) && played.length >= goal.length
  const auto = (twin || timeline) && !b.isGameOver() && side !== b.turn()
  const fen = b.fen()
  const [failed, fail] = useState(false)
  useEffect(() => {
    if (!auto) return
    const ac = new AbortController()
    const run = async () => {
      let move = '',
        why = ''
      if (twin) {
        const familiar = profile.map.get(signature(fen)) ?? []
        if (familiar.length) {
          move = familiar[Math.floor(Math.random() * familiar.length)]
          why = 'From your game history'
        } else {
          const picks = await suggestions(
            { ...defaults, mode: 'maia' },
            fen,
            [base, ...sequence(played.join(' '), base).map((m) => m.after)].slice(-8, -1),
            ac.signal,
          )
          const ranked = picks.map((p) => ({
            p,
            w:
              Math.sqrt(parseFloat(p.detail.replace('<', ''))) *
              Math.exp(profile.score(new Chess(fen).move(p.uci)) * 2),
          }))
          let roll = Math.random() * ranked.reduce((s, v) => s + v.w, 0)
          move = (ranked.find((v) => (roll -= v.w) <= 0) ?? ranked[0]).p.uci
          why = profile.count ? 'Maia weighted by your habits' : 'Maia 1500 · Play games to personalize'
        }
      } else {
        move = (await fast.search(fen, { depth: 14, ms: 500 }, ac.signal)).best
        why = 'Stockfish Lite reply'
      }
      if (ac.signal.aborted) return
      const m = new Chess(fen).move(move)
      set([...played, m.lan])
      tell(why + ' · ' + m.san)
    }
    const t = setTimeout(
      () =>
        run().catch(() => {
          if (!ac.signal.aborted) fail(true)
        }),
      240,
    )
    return () => {
      clearTimeout(t)
      ac.abort()
    }
  }, [fen, auto, retry])
  useEffect(() => {
    if (!pressure || !until || done) return
    const clock = () => {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000))
      tick(left)
      if (!left) {
        start(0)
        tell('Time expired. Try again.')
      }
    }
    clock()
    const t = setInterval(clock, 150)
    return () => clearInterval(t)
  }, [until, done])
  function reset(i = index, n = 0) {
    pick(i)
    setStep(n)
    set([])
    tell('')
    answer('')
    fail(false)
    reveal(false)
    start(0)
    if (book && black) {
      const first = sequence(lines[i] || '')[0]
      if (first) set([first.lan])
    }
  }
  function move(uci: string) {
    if (pressure && Date.now() >= until) return
    if (twin || timeline) {
      set([...played, uci])
      tell('')
      return
    }
    if (uci !== goal[played.length]?.lan) {
      tell('Try another move.')
      return
    }
    const result = [...played, uci]
    if (goal[result.length]) result.push(goal[result.length].lan)
    set(result)
    reveal(false)
    if (result.length === goal.length) {
      tell('Solved')
      award(memory ? 'Comeback' : pressure ? 'Cool under pressure' : 'Bookkeeper')
    } else tell('Correct · Continue the line')
  }
  if (memory && !item)
    return (
      <p>
        Finish a Game Review after playing a bot or another member. Mistakes costing at least ten percentage
        points in winning chances become puzzles here.
      </p>
    )
  if (timeline && !game)
    return <p>Finish a game first. Select one of its moves here to explore a different continuation.</p>
  return (
    <div className="studioGrid">
      <div>
        <Board
          {...prefs}
          fen={fen}
          bottom={side}
          last={path.at(-1)}
          arrow={hint ? goal[played.length]?.lan : undefined}
          move={quiz || done || auto || b.isGameOver() || (pressure && !until) ? undefined : move}
        />
        <p>
          {path.length
            ? sequence(path.join(' '), base)
                .map((m) => m.san)
                .join(' ')
            : 'Start position'}
        </p>
      </div>
      <div className="studioControls">
        <b>
          {b.isGameOver()
            ? b.isCheckmate()
              ? 'Checkmate'
              : 'Draw'
            : b.turn() === 'w'
              ? 'White to move'
              : 'Black to move'}
        </b>
        {twin && (
          <button
            onClick={() => {
              reset()
              flip(!black)
            }}
          >
            Play as {black ? 'White' : 'Black'}
          </button>
        )}
        {twin && (
          <p>
            {profile.count} moves from your recent games. Your twin replays familiar choices and uses Maia
            with your capture, check and piece preferences in new positions.
          </p>
        )}
        {timeline && game && (
          <>
            <select aria-label="Game" value={index} onChange={(e) => reset(+e.target.value)}>
              {games.map((g, i) => (
                <option value={i} key={g.id}>
                  {g.players.w} vs {g.players.b} · {new Date(g.id).toLocaleDateString()}
                </option>
              ))}
            </select>
            <select aria-label="Branch before" value={step} onChange={(e) => reset(index, +e.target.value)}>
              {game.moves.map((m, i) => (
                <option value={i} key={i}>
                  Before {m.num}
                  {m.color === 'w' ? '.' : '…'} {m.san}
                </option>
              ))}
            </select>
            <p>
              Played ·{' '}
              {game.moves
                .slice(step, step + 6)
                .map((m) => m.san)
                .join(' ')}
            </p>
            <small>Try a different move. Stockfish replies without changing your original game.</small>
          </>
        )}
        {quiz && (
          <>
            <p>Who played White? Replay the opening to spot their style.</p>
            <button
              onClick={() => setStep(Math.min(step + 2, goal.length))}
              disabled={step === goal.length}
            >
              Next pair
            </button>
            {masters.map(([name]) => (
              <button
                key={name}
                disabled={!!guess}
                onClick={() => {
                  answer(name)
                  if (name === master[0]) award('Historian')
                }}
              >
                {name}
              </button>
            ))}
            {guess && (
              <p>
                {guess === master[0] ? 'Correct' : 'White was ' + master[0]} · vs {master[1]}
              </p>
            )}
          </>
        )}
        {pressure && (
          <>
            <select
              aria-label="Time per puzzle"
              disabled={!!until}
              value={speed}
              onChange={(e) => time(+e.target.value)}
            >
              {[10, 15, 30, 60].map((t) => (
                <option key={t} value={t}>
                  {t} seconds
                </option>
              ))}
            </select>
            <button
              className="primary"
              disabled={!!until && !done}
              onClick={() => {
                reset()
                tick(speed)
                start(Date.now() + speed * 1000)
              }}
            >
              {done ? 'Repeat' : until ? remaining + ' s' : 'Start clock'}
            </button>
          </>
        )}
        {book && (
          <>
            <select aria-label="Repertoire" value={index} onChange={(e) => reset(+e.target.value)}>
              {lines.map((l, i) => (
                <option value={i} key={i}>
                  {i + 1} · {l}
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                reset()
                flip(!black)
                set(black ? [] : [goal[0].lan])
              }}
            >
              Train as {black ? 'White' : 'Black'}
            </button>
            <input placeholder="e4 c5 Nf3 d6" value={text} onChange={(e) => type(e.target.value)} />
            <button
              onClick={() => {
                try {
                  const path = sequence(text.replace(/\d+\.+/g, ''))
                  if (path.length < 2 || path.length > 60) throw Error()
                  const l = path.map((m) => m.san).join(' ')
                  if (lines.includes(l)) {
                    reset(lines.indexOf(l))
                    return
                  }
                  const next = [...lines, l]
                  if (!save('lines', next)) throw Error()
                  store(next)
                  type('')
                  reset(lines.length)
                  set(black ? [path[0].lan] : [])
                } catch {
                  tell('Use 2–60 legal moves from the start.')
                }
              }}
            >
              Save & practice
            </button>
            {lines.length > 1 && (
              <button
                onClick={() => {
                  const next = lines.filter((_, i) => i !== index)
                  if (confirm('Remove this line?')) {
                    store(next)
                    save('lines', next)
                    reset(0)
                    flip(false)
                    set([])
                  }
                }}
              >
                Remove line
              </button>
            )}
          </>
        )}
        {memory && (
          <p>
            Challenge {index + 1} of {mistakes.length} · You played {item.played}. Find the stronger move.
          </p>
        )}
        {(memory || book || pressure) && !done && (
          <button onClick={() => reveal(!hint)}>{hint ? 'Hide hint' : 'Hint'}</button>
        )}
        {failed && (
          <button
            onClick={() => {
              fail(false)
              again(retry + 1)
            }}
          >
            Engine paused · Retry
          </button>
        )}
        <strong role="status">{auto && !failed ? 'Thinking…' : note}</strong>
        <div className="row">
          <button onClick={() => reset(index, timeline ? step : 0)}>Reset</button>
          {!(book || timeline || twin) && (
            <button
              onClick={() =>
                reset((index + 1) % (memory ? mistakes.length : quiz ? masters.length : drills.length))
              }
            >
              Next
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
