import { useEffect, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from './Board'
import { type Config, type Match, read, save, colorName } from './game'
import { fast } from './engine'
import { openingFor } from './openings'
import type { Prefs } from './players'
import masters from './masters.json'
import { Studio, toolsList } from './Studio'
import { cloud } from './Account'
export const labs = [
  'Position Simulator',
  'Play Against Yourself',
  'Opening Coach',
  'Monthly Recap',
  'Appearance',
  'Analysis Room',
] as const
type Lab = (typeof labs)[number]
type Props = {
  tab: Lab
  games: Match[]
  prefs: Prefs
  subject?: string
  active: boolean
  start: (c: Partial<Config>) => void
  review: (m: Match) => void
  back: () => void
}
function simulator(fen: string, speed:'quick'|'mix'): Partial<Config> {
  const modes = [
    'maia',
    'max',
    'clubBot',
    'style',
    'rated',
    'dragon',
    'rodent',
    'coach',
  ] as const
  const mode = speed==='quick' ? 'rated' : modes[Math.floor(Math.random() * modes.length)]
  const elo = 100 + 100 * Math.floor(Math.random() * 26)
  return {
    mode,
    startFen: fen,
    simulatorSpeed: speed,
    side: new Chess(fen).turn(),
    time: 10,
    opening: '',
    styleElo: Math.max(mode === 'rodent' ? 1320 : 800, elo),
    rated: 1320 + Math.floor(Math.random() * 1871),
    coach: Math.min(2000, Math.max(1000, elo)),
    maia: elo,
    evolve: false,
    challenge: false,
  }
}
function Simulator({ prefs, start, active }: Props) {
  const [i, pick] = useState(() => {
    const saved = read<number>('simIndex', 0)
    return Number.isInteger(saved) && masters[saved] ? saved : 0
  })
  const [query, search] = useState('')
  const [side, filter] = useState('')
  const words = query.toLowerCase().trim().split(/\s+/)
  const matches = masters.flatMap((m, n) =>
    (!side || m.fen.split(' ')[1] === side) && words.every(w => m.label.toLowerCase().includes(w))
      ? [n] : [])
  const selected = matches.includes(i) ? i : matches[0] ?? i
  const found = matches.length > 0
  const [speed,setSpeed]=useState(() => read<string>('simSpeed','quick')==='mix'?'mix' as const:'quick' as const)
  useEffect(()=>{
    if (!active && speed==='quick') void fast.init().catch(()=>{ /* Search retries on demand. */ })
  },[active,speed])
  const g = masters[selected],
    turn = new Chess(g.fen).turn()
  function select(n: number) {
    save('simIndex', n)
    pick(n)
  }
  return (
    <div className="visionGrid sim14">
      <div className="simBoard"><Board {...prefs} fen={g.fen} bottom={turn} />{!found && <span>Adjust the filters to choose a game</span>}</div>
      <div className="labStack">
        <div className="simMeta" role="status">
          <span>{side || query ? matches.length + (matches.length===1?' game':' games') : 'Game '+(selected+1)+' of '+masters.length}</span>
          {found && <span>Move {g.fen.split(' ')[5]} · {colorName(turn)} to play</span>}
        </div>
        <h2>{found ? g.label : 'No matching games'}</h2>
        <div className="simFilters">
          <input type="search" placeholder="Player or year" aria-label="Search by player or year"
            maxLength={64} value={query} onChange={e=>search(e.target.value)}/>
          <select aria-label="Play as" value={side} onChange={e=>filter(e.target.value)}>
            <option value="">Either side</option>
            <option value="w">White</option>
            <option value="b">Black</option>
          </select>
        </div>
        {found ? <div className="simPicker">
          <select aria-label="Choose master game" value={selected} onChange={e=>select(+e.target.value)}>
            {matches.map(n=><option key={n} value={n}>{n+1}. {masters[n].label}</option>)}
          </select>
          <button className="smallBtn" disabled={matches.length<2} onClick={()=>{
            const others = matches.filter(n=>n!==selected)
            select(others[Math.floor(Math.random()*others.length)])
          }}>Shuffle</button>
        </div> : <button className="smallBtn" onClick={()=>{search('');filter('')}}>Clear filters</button>}
        <div>
          <div className="simSpeed" role="group" aria-label="Engine selection">
            {(['quick','mix'] as const).map(k=><button key={k} aria-pressed={speed===k}
              onClick={()=>{setSpeed(k);save('simSpeed',k)}}>{k==='quick'?'Quick play':'All engines'}</button>)}
          </div>
          <small>{speed==='quick'?'Stockfish Lite · Random rating from 1320 to 3190':'Random opponent · Beginner to full Stockfish. Larger engines take longer to load.'}</small>
        </div>
        <button
          className="primary"
          disabled={active || !found}
          onClick={() => {select(selected);start(simulator(g.fen,speed))}}
        >
          Play from here →
        </button>
        {active && <small>Finish your current game first.</small>}
        {found && <details key={selected}>
          <summary>See the original moves</summary>
          <p>{g.line}</p>
        </details>}
        <small>
          Carlsen game records from PGN Mentor. Both players rated 2630 or
          higher.
        </small>
      </div>
    </div>
  )
}
function Coach({ games, prefs, review }: Props) {
  const matches = games.filter(
    (g) =>
      !g.config.local && g.moves.some((m, j) => j < 16 && m.color === g.side),
  )
  const [i, select] = useState(0),
    [n, seek] = useState(0),
    [hint, set] = useState('')
  const g = matches[i],
    options =
      g?.moves
        .slice(0, 16)
        .flatMap((m, j) => (m.color === g.side ? [j] : [])) || []
  const at = options[n] ?? 0,
    fen = g && (at ? g.moves[at - 1].fen : g.base)
  useEffect(() => {
    if (!g) return
    const ac = new AbortController()
    set('Checking with Stockfish…')
    fast
      .search(fen, { depth: 15, ms: 1100 }, ac.signal)
      .then(({ lines }) => {
        if (ac.signal.aborted) return
        const b = new Chess(fen),
          pv = lines[0].pv
        set(
          (pv[0] === g.moves[at].uci
            ? 'You found the top move. '
            : 'Try this line instead. ') +
            pv
              .slice(0, 5)
              .map((m) => b.move(m).san)
              .join(' '),
        )
      })
      .catch(() => {
        if (!ac.signal.aborted)
          set('Engine unavailable. Download the lite engine in Settings.')
      })
    return () => ac.abort()
  }, [fen, g, at])
  if (!g)
    return (
      <p>
        Play a bot or online game first. Your first eight decisions will appear
        here.
      </p>
    )
  return (
    <div className="visionGrid">
      <Board {...prefs} fen={fen} bottom={g.side} />
      <div className="labStack">
        <select
          value={i}
          aria-label="Recent opening"
          onChange={(e) => {
            select(+e.target.value)
            seek(0)
          }}
        >
          {matches.map((m, j) => (
            <option key={m.id} value={j}>
              {j + 1}. {openingFor(m.moves)?.name || 'Unclassified'} ·{' '}
              {m.players[m.side === 'w' ? 'b' : 'w']}
            </option>
          ))}
        </select>
        <h2>You played {g.moves[at].san}</h2>
        <p role="status">{hint}</p>
        <button
          className="primary"
          onClick={() => seek((n + 1) % options.length)}
        >
          Next decision · {n + 1}/{options.length}
        </button>
        <button className="smallBtn" onClick={() => review(g)}>
          Review game
        </button>
      </div>
    </div>
  )
}
function Recap({ games, review }: Props) {
  const key = (date: number) =>
    new Date(date).toLocaleDateString('en', { year: 'numeric', month: 'long' })
  const months = [...new Set([key(Date.now()), ...games.map((g) => key(g.id))])]
  const [month, set] = useState(months[0])
  const list = games.filter(
    (g) =>
      !g.config.local && key(g.id) === month && g.result && g.result !== '*',
  )
  const wins = list.filter(
    (g) => g.result === (g.side === 'w' ? '1-0' : '0-1'),
  ).length
  const draws = list.filter((g) => g.result === '1/2-1/2').length
  const losses = list.length - wins - draws
  return (
    <div className="labStack">
      <select
        aria-label="Month"
        value={month}
        onChange={(e) => set(e.target.value)}
      >
        {months.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
      <p>
        From your last 50 saved games · {wins} {wins === 1 ? 'win' : 'wins'} · {draws} {draws === 1 ? 'draw' : 'draws'} ·{' '}
        {losses} {losses === 1 ? 'loss' : 'losses'}
      </p>
      <div className="medals12">
        {[
          wins > 0 && 'First victory',
          wins >= 5 && 'Five wins',
          list.length >= 10 && 'Ten games',
          list.some(
            (g) =>
              g.moves.at(-1)?.san.endsWith('#') &&
              g.moves.at(-1)?.color === g.side,
          ) && 'Checkmate',
        ]
          .filter(Boolean)
          .map((s) => (
            <b key={String(s)}>✦ {s}</b>
          ))}
      </div>
      {!list.length && (
        <p>No games saved this month. Finish a game to start your recap.</p>
      )}
      {list.map((g) => (
        <button className="smallBtn" key={g.id} onClick={() => review(g)}>
          {g.players.w} vs {g.players.b} · {g.result} →
        </button>
      ))}
    </div>
  )
}
export function decorate() {
  const v = read<Record<string, string>>('visual12', {})
  document.body.dataset.scene = v.scene || 'Still'
  document.body.dataset.frame = v.frame || 'Plain'
  document.body.dataset.angle = v.angle || 'Flat'
  document.body.dataset.tone = v.tone || 'Classic'
  for (const k of ['brand', 'pale', 'tile'])
    if (/^#[a-f0-9]{6}$/i.test(v[k]))
      document.body.style.setProperty('--' + k, v[k])
    else document.body.style.removeProperty('--' + k)
  window.dispatchEvent(new Event('knightMark'))
}
function Appearance() {
  const [code, input] = useState(''),
    [msg, note] = useState('')
  const defaults = ['#acda9b', '#eeeed2', '#769656']
  const colors = ['brand', 'pale', 'tile']
  const [v, edit] = useState(() => read<Record<string, string>>('visual12', {}))
  function set(next: typeof v) {
    const data = { ...next, theme: v.theme }
    save('visual12', data)
    edit(data)
    decorate()
  }
  const palette = colors.map((k, i) => v[k] || defaults[i])
  return (
    <div className="labStack">
      <p>Customize this browser. Select a new theme to reset custom colors.</p>
      {Object.entries({
        scene: ['Still', 'Aurora', 'Winter', 'Spring', 'Autumn', 'Summer'],
        frame: ['Plain', 'Orbit', 'Gold', 'Prism'],
        angle: ['Flat', 'Perspective'],
        tone: ['Classic', 'Wood', 'Marble', 'Digital', 'Mechanical'],
      }).map(([k, values], i) => (
        <label key={k}>
          {['Wallpaper', 'Profile frame', 'Board perspective', 'Move sound'][i]}
          <select
            value={v[k] || values[0]}
            onChange={(e) => set({ ...v, [k]: e.target.value })}
          >
            {values.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      ))}
      <div className="medals12">
        {['brand', 'pale', 'tile'].map((k, i) => (
          <label key={k}>
            {['Accent', 'Light squares', 'Dark squares'][i]}
            <input
              type="color"
              value={v[k] || ['#acda9b', '#eeeed2', '#769656'][i]}
              onChange={(e) => set({ ...v, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <div
        className="sample12"
        style={{
          background:
            'conic-gradient(' +
            palette[1] +
            ' 25%,' +
            palette[2] +
            ' 0 50%,' +
            palette[1] +
            ' 0 75%,' +
            palette[2] +
            ' 0) 0 0/64px 64px',
        }}
      />
      <details>
        <summary>Share or import colors</summary>
        <p>Share this palette code</p>
        <input
          readOnly
          aria-label="Palette code"
          onFocus={(e) => e.target.select()}
          value={palette.join(' ')}
        />
        <input
          value={code}
          aria-label="Import palette"
          placeholder="#acda9b #eeeed2 #769656"
          onChange={(e) => input(e.target.value)}
        />
        <button
          className="smallBtn"
          onClick={() => {
            const parts = code.trim().split(/\s+/)
            if (
              parts.length !== 3 ||
              !parts.every((p) => /^#[0-9a-f]{6}$/i.test(p)) ||
              parts[1].toLowerCase() === parts[2].toLowerCase()
            )
              return note(
                'Enter three hex colors with different board squares.',
              )
            set({ ...v, brand: parts[0], pale: parts[1], tile: parts[2] })
            note('Colors applied.')
          }}
        >
          Apply colors
        </button>
        <p role="status">{msg}</p>
      </details>
      <button className="smallBtn" onClick={() => set({})}>
        Restore theme defaults
      </button>
    </div>
  )
}
function Shared({ prefs, subject }: Props) {
  const [code, edit] = useState(''),
    [room, sync] = useState<{ code: string; rev: number; moves: string[] }>(),
    [note, tell] = useState(''),
    [busy, wait] = useState(false)
  async function send(op: string, uci?: string) {
    if (!subject) return
    if (op !== 'read') wait(true)
    try {
      const value = await cloud(subject, 'studyRoom', {
        op,
        code: room?.code || code,
        rev: room?.rev,
        uci,
      })
      sync((old) => (old && old.rev > value.rev ? old : value))
      if (op !== 'read') tell('')
    } catch (e) {
      tell((e as Error).message)
    } finally {
      if (op !== 'read') wait(false)
    }
  }
  useEffect(() => {
    if (!room) return
    const id = setInterval(() => {
      if (!document.hidden && !busy) void send('read')
    }, 2200)
    return () => clearInterval(id)
  }, [room?.code, busy])
  if (!subject) return <p>Sign in from your profile to create or join a private analysis room.</p>
  const b = new Chess(),
    moves = room?.moves.map((m) => b.move(m).san)
  return (
    <div className="visionGrid">
      <Board
        {...prefs}
        bottom="w"
        fen={b.fen()}
        last={room?.moves.at(-1)}
        move={room && !busy ? (uci) => send('move', uci) : undefined}
      />
      <div className="labStack">
        {room ? (
          <>
            <b>Invite code · {room.code}</b>
            <button
              className="smallBtn"
              onClick={() =>
                navigator.clipboard
                  .writeText(room.code)
                  .then(() => tell('Code copied.'))
                  .catch(() => tell('Select the code above to copy it.'))
              }
            >
              Copy code
            </button>
            <small>
              Anyone you give this code can edit the board for 24 hours.
            </small>
            <p>{moves?.join(' ') || 'Make a move to start the shared line.'}</p>
            <button
              className="smallBtn"
              disabled={busy || !room.moves.length}
              onClick={() => send('undo')}
            >
              Undo last move
            </button>
          </>
        ) : (
          <>
            <button
              className="primary"
              disabled={busy}
              onClick={() => send('create')}
            >
              Create room
            </button>
            <input
              aria-label="Analysis invite code"
              value={code}
              placeholder="Invite code"
              maxLength={16}
              onChange={(e) => edit(e.target.value.trim().toUpperCase())}
            />
            <button
              className="smallBtn"
              disabled={busy || code.length !== 16}
              onClick={() => send('join')}
            >
              Join room
            </button>
          </>
        )}
        <p role="status">{note}</p>
      </div>
    </div>
  )
}
export function Extras(p: Props) {
  const i = labs.indexOf(p.tab)
  return (
    <section className="workbench extras12">
      <button className="link" onClick={p.back}>
        ‹ Back
      </button>
      <h1>{p.tab}</h1>
      {i===1&&<p>Practice against your own move history. Maia plays unfamiliar positions using your style.</p>}
      {i === 0 ? (
        <Simulator {...p} />
      ) : i === 1 ? (
        <Studio mode={toolsList[0]} games={p.games} prefs={p.prefs} />
      ) : i === 2 ? (
        <Coach {...p} />
      ) : i === 3 ? (
        <Recap {...p} />
      ) : i === 4 ? (
        <Appearance />
      ) : (
        <Shared {...p} />
      )}
    </section>
  )
}
