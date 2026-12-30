import {StatTable,StatsHeader} from './StatTable'
import { cue } from './sound'
import drills from './drills.json'
import { Arena } from './Arena'
import { Patterns } from './Patterns'
import { Trends } from './Reports'
import { useEffect, useMemo, useState } from 'react'
import { Chess, type Color } from 'chess.js'
import { Lightbulb, RotateCcw, Trophy } from 'lucide-react'
import { Board } from './Board'
import { PlayerStrip, type Prefs } from './players'
import { type Config, type Line, type Match, clocks,colorName, read, save } from './game'
import { explain } from './explain'
import { openingFor } from './openings'

import mating from './attack.json'
import defense from './defend.json'
type Props = { games: Match[]; prefs: Prefs; cfg: Config; review: (line: Line) => void }
const tabs = ['Daily', 'Defense', 'Patterns', 'Rush', 'Arena', 'Chess DNA'] as const
export function Training(
  props: Props & { navigate?:(tab:typeof tabs[number])=>void;profile?:()=>void;stats?: boolean; arena?: boolean; initial?: 'Defense' | 'Patterns' | 'Rush' },
) {
  const [tab, set] = useState<(typeof tabs)[number]>(
    props.stats ? 'Chess DNA' : props.arena ? 'Arena' : (props.initial ?? 'Daily'),
  )
  const nav = props.arena ? null : (
    <div className="segmented trainingTabs">
      {tabs.map((t) => (
        <button key={t} onClick={() => props.navigate?props.navigate(t):set(t)} className={t === tab ? 'active' : ''}>
          {t}
        </button>
      ))}
    </div>
  )
  if (tab === 'Rush') return <Rush key={String(props.prefs.flags?.hard)} prefs={props.prefs} nav={nav} />
  if (tab === 'Patterns') return <Patterns prefs={props.prefs} nav={nav} />
  if (tab === 'Arena') return <Arena {...props} nav={nav} />
  if (tab === 'Chess DNA') return <DNA {...props} games={props.games.filter((g) => !g.config.local&&!!g.result&&g.result!=='*')} nav={props.stats?null:nav} />
  return <Tactics key={tab} defend={tab === 'Defense'} prefs={props.prefs} nav={nav} />
}
function Tactics({ defend, prefs, nav }: { defend: boolean; prefs: Prefs; nav: React.ReactNode }) {
  const date = new Date(),
    day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000)
  const f = prefs.flags ?? {}
  const goal = defend
    ? 'Find a move that prevents checkmate on the next turn.'
    : 'Find the check that leaves no escape.'
  const hindi = defend ? 'अगली चाल में मात होने से बचें।' : 'एक चाल में मात दें।'
  const [stats, update] = useState(() =>
    read('puzzleStats', { rating: 1000, points: 0, seen: [] as string[] }),
  )
  const [seconds, tick] = useState(0)
  const bank = defend ? defense : mating
  const [index, setIndex] = useState(defend ? read<number>('step-defense12',0)%bank.length : day % bank.length)
  const [done, finish] = useState(''),
    [hint, show] = useState(false),
    [message, tell] = useState('')
  const [solved, record] = useState(() => read<number[]>('daily', []))
  const b = useMemo(() => {
    const game = new Chess()
    game.load(bank[index])
    return game
  }, [index, bank])
  const answers = useMemo(
    () =>
      b
        .moves({ verbose: true })
        .filter((m) =>
          defend ? !new Chess(m.after).moves().some((r) => r.endsWith('#')) : m.san.endsWith('#'),
        ),
    [b, defend],
  )
  useEffect(() => {
    if (done || f.timer === false) return
    const id = setInterval(() => tick((v) => v + 1), 1000)
    return () => clearInterval(id)
  }, [done, f.timer, index])
  function move(uci: string) {
    const m = new Chess(b.fen()).move(uci)
    const ok = answers.some((x) => x.lan === uci)
    const key = day + '-' + defend + '-' + index
    if (!stats.seen.includes(key)) {
      const next = {
        points: stats.points + (f.points !== false && ok && !hint ? 10 : 0),
        rating: Math.max(100, stats.rating + (hint ? 0 : ok ? 8 : -6)),
        seen: [...stats.seen.slice(-99), key],
      }
      update(next)
      save('puzzleStats', next)
    }
    if (f.narrate && (ok || f.mistakes !== false)) cue(ok ? 'solved' : 'retry')
    if (!ok) {
      if (f.mistakes === false) {
        tell('Try again.')
        return
      }
      const mate = new Chess(m.after).moves().find((r) => r.endsWith('#'))
      tell(
        defend
          ? m.san + ' allows ' + mate + '. Try again.'
          : m.san + ' leaves a reply. Look for another check.',
      )
      return
    }
    finish(m.lan)
    tell(defend ? m.san + ' stops the immediate mate. ' + explain(b.fen(), uci) : explain(b.fen(), uci))
    if (!defend && index === day % bank.length && !solved.includes(day)) {
      const history = [...solved, day]
      record(history)
      save('daily', history)
    }
  }
  function reset(i: number) {
    tick(0)
    setIndex(i)
    if(defend)save("step-defense12",i)
    tell('')
    finish('')
    show(false)
  }
  let streak = 0
  for (let d = solved.includes(day) ? day : day - 1; solved.includes(d); d--) streak++
  const player = (c: Color) => (
    <PlayerStrip review color={c} name={c === b.turn() ? 'Your move' : 'Opponent'} extra={colorName(c)} />
  )
  const completed = answers.find((m) => m.lan === done)
  return (
    <>
      <section className="left">
        {player(b.turn() === 'w' ? 'b' : 'w')}
        <div className="boardBox">
        <Board
          {...prefs}
          bottom={b.turn()}
          fen={completed?.after ?? b.fen()}
          last={done || undefined}
          move={done ? undefined : move}
          arrow={hint && f.hints !== false && !done ? answers[0]?.lan : undefined}
          mark={done ? { label: '✓', color: '#2abd86' } : undefined}
        />
        </div>
        {player(b.turn())}
      </section>
      <section className="panel trainPanel">
        {nav}
        <div className="trainingHero">
          <Trophy size={28} />
          <small>
            {defend
              ? 'Defense trainer'
              : index === day % bank.length
                ? 'Daily challenge'
                : 'Extra practice'}
          </small>
          <h2>{f.goals === false ? 'Find the best move' : defend ? 'Stop checkmate' : 'Mate in one'}</h2>
          <p>
            {colorName(b.turn())} to move.{' '}
            {f.goals === false
              ? null
              : f.bilingual
                ? goal + ' ' + hindi
                : prefs.lang === 'hi'
                  ? hindi
                  : goal}
          </p>
        </div>
        <div className="row between">
          <h3>
            Position {index + 1} of {bank.length}
          </h3>
          {f.streak !== false && <span className="tag max">{streak} day streak</span>}
        </div>
        <small>
          {f.points !== false && stats.points + ' pts · '}
          {(f.rating || f.points === false) && 'Practice rating ' + stats.rating + ' · '}
          {f.timer !== false && seconds + 's'}
        </small>
        <div className="lesson">
          <strong>{done ? 'Solved' : message ? 'Try again' : 'Find your move'}</strong>
          <p aria-live="polite">{message || 'Move a piece on the board.'}</p>
        </div>
        <div className="actions">
          {f.hints !== false && (
            <button
              disabled={!!done}
              onClick={() => {
                if (!hint && f.narrate) cue('threats')
                show(!hint)
              }}
            >
              <Lightbulb size={16} />
              {hint ? 'Hide hint' : 'Hint'}
            </button>
          )}
          <button onClick={() => reset(index)}>
            <RotateCcw size={16} />
            Restart
          </button>
        </div>
        <button className="primary" onClick={() => reset((index + 1) % bank.length)}>
          Next position
        </button>
      </section>
    </>
  )
}
function DNA({ games, nav, prefs,review,profile,navigate }: Props & { navigate?:(tab:typeof tabs[number])=>void; nav: React.ReactNode;profile?:()=>void }) {
  const [days,period]=useState(90)
  const [kind,format]=useState('All stats')
  const [source,group]=useState('All games')
  const [opening,choose]=useState('')
  const [side, filter] = useState<Color | 'all'>('all')
  const all = games.length
  games = games.filter((g) => side === 'all' || side === g.side)
  games=games.filter(g=>(!days||g.id>=Date.now()-days*86400000)&&(source==='All games'||(source==='Rated'?g.ratingChange?.counted:source==='Online'?g.config.online:!g.config.online)))
  const formats=games
  games=games.filter(g=>kind==='All stats'||clocks[g.config.time]?.kind===kind)
  const moves = games.flatMap((g) => g.moves.filter((m) => m.color === g.side))
  const cells = Array.from({ length: 64 }, (_, i) => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8)))
  if (side === 'b') cells.reverse()
  const visits = new Map<string, number>()
  moves.forEach((m) => {
    const to = m.uci.slice(2, 4)
    visits.set(to, (visits.get(to) ?? 0) + 1)
  })
  const sorted = [...visits].sort((a, b) => b[1] - a[1])
  const most = sorted[0]?.[1] || 1
  const wins = games.filter((g) => g.result === (g.side === 'w' ? '1-0' : '0-1')).length
  const draws = games.filter((g) => g.result === '1/2-1/2').length
  const captures = moves.filter((m) => m.san.includes('x')).length
  const checks = moves.filter((m) => /[+#]/.test(m.san)).length
  const pct = (n: number) => (moves.length ? Math.round((n * 100) / moves.length) + '%' : '—')
  const families = new Map<string, { games: number; wins: number }>()
  for (const g of games) {
    const family = openingFor(g.moves)?.name.split(':')[0] ?? 'Unclassified'
    const stats = families.get(family) ?? { games: 0, wins: 0 }
    stats.games++
    if (g.result === (g.side === 'w' ? '1-0' : '0-1')) stats.wins++
    families.set(family, stats)
  }
  return (
    <section className="panel dnaPanel">
      {nav}
      <StatsHeader prefs={prefs} profile={profile}/>
      <div className="statFilters">
        <select aria-label="Time format" value={kind} onChange={e=>format(e.target.value)}>{['All stats','Bullet','Blitz','Rapid','Classical','Daily','Practice'].map(v=><option key={v}>{v}</option>)}</select>
        <select aria-label="Stats period" value={days} onChange={e=>period(+e.target.value)}>{[7,30,90,365,0].map(v=><option key={v} value={v}>{v?v+' days':'All time'}</option>)}</select>
        <select aria-label="Opponent type" value={source} onChange={e=>group(e.target.value)}>{['All games','Online','Rated','Bots'].map(v=><option key={v}>{v}</option>)}</select>
      </div>
      <div className="row between">
        <h2>Your stats</h2>
        <div className="filters">
          {(['all', 'w', 'b'] as const).map((c) => (
            <button key={c} aria-pressed={side === c} onClick={() => filter(c)}>
              {c === 'all' ? 'All' : colorName(c)}
            </button>
          ))}
        </div>
      </div>
      <StatTable games={games} formats={formats} kind={kind} format={format} review={review}/>
      {navigate && <section aria-label="Chess DNA practice">
        <h3>Chess DNA · Practice</h3>
        <div className="dnaTracks">
          {([
            ['Daily','Attack',mating.length,'Mate in one'],
            ['Defense','Defense',defense.length,'Stop checkmate'],
            ['Patterns','Patterns',150,'Spot a tactic'],
            ['Rush','Puzzle Rush',drills.filter(d=>prefs.flags?.hard ? d.rating>=1400 : d.rating<1400).length,'Beat the clock']
          ] as const).map(([target,label,count,goal])=>
            <button key={target} onClick={()=>navigate(target)}>
              <strong>{label}</strong><small>{goal}</small><span>{count} positions →</span>
            </button>)}
        </div>
      </section>}
      <h3>Playing style · {moves.length} moves</h3>
      <div className="stats">
        <span>
          <b>{pct(captures)}</b>Captures
        </span>
        <span>
          <b>{pct(checks)}</b>Checks
        </span>
        <span>
          <b>
            {games.filter((g) => g.moves.some((m) => m.color === g.side && m.san.startsWith('O-O'))).length}
          </b>
          Games castled
        </span>
      </div>
      {!!moves.length && (
        <div className="heatReport">
          <div className="heatGrid">
            {cells.map((square) => {
              const count = visits.get(square) ?? 0
              return (
                <span
                  key={square}
                  title={square + ' · ' + count + ' moves'}
                  style={{
                    background: count
                      ? 'color-mix(in srgb,#9975ff ' + (30 + (70 * count) / most) + '%, #22243b)'
                      : '#26273c',
                  }}
                >
                  {count || ''}
                </span>
              )
            })}
          </div>
          <div>
            <h3>Where you land</h3>
            <p>Moves ending on each square, with {side === 'b' ? 'Black' : 'White'} at the bottom.</p>
            <div className="topSquares">
              {sorted.slice(0, 3).map(([sq, n]) => (
                <span key={sq}>
                  <strong>{sq}</strong> × {n}
                </span>
              ))}
            </div>
            <h3>Game results</h3>
            <div className="winBar">
              {[wins, draws, games.length - wins - draws].map((n, i) => (
                <i key={i} style={{ flex: n }} />
              ))}
            </div>
            <p>
              {wins} won · {draws} drawn · {games.length - wins - draws} lost
            </p>
          </div>
        </div>
      )}
      <Trends games={games} />
      <h3>Opening results</h3>
      {!games.length ? (
        <p>{all ? 'No games yet with this color.' : 'Finish a game in Play to get your first report.'}</p>
      ) : (
        [...families]
          .sort((a, b) => b[1].games - a[1].games)
          .map(([name, s]) => (
            <div key={name}><button className="row between openingStat" aria-expanded={opening===name} onClick={()=>choose(opening===name?'':name)}>
              <span>{name}</span>
              <b>
                {s.wins}/{s.games} wins {opening===name?'−':'+'}
              </b>
            </button>
            {opening===name&&games.filter(g=>(openingFor(g.moves)?.name.split(':')[0]??'Unclassified')===name).map(g=><button className="smallBtn" key={g.id} onClick={()=>review(g)}>{new Date(g.id).toLocaleDateString()} · {g.result} · Review</button>)}
            </div>
          ))
      )}
    </section>
  )
}

function Rush({ prefs, nav }: { prefs: Prefs; nav: React.ReactNode }) {
  const [best, record] = useState(() => read('rushBest', 0)),
    [until, start] = useState(0),
    [left, tick] = useState(0),
    [score, set] = useState(0),
    [i, next] = useState(0),
    [errors, fail] = useState(0)
  const list = useMemo(
    () => drills.filter((d) => (prefs.flags?.hard ? d.rating >= 1400 : d.rating < 1400)),
    [prefs.flags?.hard],
  )
  const progressKey = prefs.flags?.hard ? 'rushHardOffset' : 'rushOffset'
  const [offset,begin] = useState(()=>read<number>(progressKey,0)%list.length)
  const q = list[(offset+i) % list.length] ?? drills[i % drills.length]
  const b = useMemo(() => {
    const c = new Chess(q.fen)
    c.move(q.moves[0])
    return c
  }, [q])
  useEffect(() => {
    if (!until) return
    const t = setInterval(() => {
      const n = Math.max(0, Math.ceil((until - Date.now()) / 1000))
      tick(n)
      if (!n) clearInterval(t)
    }, 200)
    return () => clearInterval(t)
  }, [until])
  function move(u: string) {
    if (Date.now() >= until) return
    if (u === q.moves[1]) {
      set(score + 1)
      if (score + 1 > best) {
        record(score + 1)
        save('rushBest', score + 1)
      }
    } else fail(errors + 1)
    save(progressKey,(offset+i+1)%list.length)
    next(i + 1)
  }
  return (
    <>
      <section className="left">
        <div className="boardBox">
        <Board
          {...prefs}
          fen={b.fen()}
          last={q.moves[0]}
          bottom={b.turn()}
          move={left ? move : undefined}
        />
        </div>
      </section>
      <section className="panel trainPanel">
        {nav}
        <h2>Puzzle Rush</h2>
        <p>Play the first move of each solution in 60 seconds. Every attempt advances the board.</p>
        <h3>
          {left ? left + 's' : until ? 'Time’s up' : 'Ready'} · Best {best}
        </h3>
        <p>
          {score} solved · {errors} missed
        </p>
        {left ? (
          <b>
            {colorName(b.turn())} to play {prefs.flags?.rating && ' · ' + q.rating}
          </b>
        ) : (
          <button
            className="primary"
            onClick={() => {
              set(0)
              fail(0)
              begin(read<number>(progressKey,0)%list.length)
              next(0)
              start(Date.now() + 60000)
              tick(60)
            }}
          >
            Start Rush
          </button>
        )}
      </section>
    </>
  )
}
