import { cloud, hosted } from './Account'
import { useEffect, useMemo, useState } from 'react'
import { Chess, type Color } from 'chess.js'
import { Star, GitBranch, Search, BookOpen, RotateCcw, Lightbulb } from 'lucide-react'
import { Board } from './Board'
import { SideIcon } from './Pieces'
import { Modal, Steps } from './controls'
import { useArrows, type Prefs } from './players'
import { explain } from './explain'
import { colorName, read, save } from './game'

import { book, routes, type Entry } from './bookLines'
const featured = [
  'Italian Game',
  'Sicilian Defense: Najdorf Variation',
  'London System',
  'French Defense',
  'Ruy Lopez',
  "Queen's Gambit",
  'Caro-Kann Defense',
  'Scotch Game',
  'English Opening',
  "King's Indian Defense",
]
const picks = featured.flatMap((name) =>
  book.find((e) => e[1] === name) ? [book.find((e) => e[1] === name)!] : [],
)
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '')
export function Openings({ prefs,member,plans }: { prefs: Prefs; member?:string; plans:()=>void }) {
  const [pack,choose]=useState('Standard')
  const [extra,load]=useState<Entry[]>([])
  const [failure,fail]=useState(false)
  const [attempt,retry]=useState(0)
  useEffect(()=>{
    if(!member)return
    let active=true
    cloud(member,'goldLines').then(r=>{if(active)load(r.lines)}).catch(()=>{if(active)fail(true)})
    return ()=>{active=false}
  },[member,attempt])
  const catalog=useMemo(()=>[...book,...extra],[extra])
  const [sets, update] = useState(() => ({
    w: read<string[]>('repertoire-w', read('repertoire', [])),
    b: read<string[]>('repertoire-b', read('repertoire', [])),
  }))
  const [custom, edit] = useState(() => ({
    w: read<string[]>('custom-w', []),
    b: read<string[]>('custom-b', []),
  }))
  const [explore, open] = useState(false)
  const [shelf, filter] = useState(false)
  const [side, orient] = useState<Color>('w')
  const saved = sets[side]
  const [selected, select] = useState(picks[0])
  const [query, search] = useState('')
  const [term, commit] = useState('')
  const [limit, extend] = useState(16)
  useEffect(()=>{
    if(!query){commit('');return}
    const timer=setTimeout(()=>commit(query),150)
    return ()=>clearTimeout(timer)
  },[query])
  const [colorFilter, filterColor] = useState('both')
  useEffect(()=>extend(16),[term,pack,shelf,colorFilter])
  const [idx, seek] = useState(0)
  const [practice, train] = useState(false)
  const [hint, reveal] = useState(false)
  const [wrong, miss] = useState(false)
  const list = useMemo(() => {
    const q = normalize(term)
    const pool = shelf
      ? [
          ...custom[side].map((text, i): Entry => ['Mine', 'Custom line ' + (i + 1), text]),
          ...catalog.filter((e) => saved.includes(e[2])),
        ]
      : pack==='Standard' ? (q ? catalog : book) : extra.filter(e=>pack==='All Gold'||/gambit/i.test(e[1])===(pack==='Gambits'))
    const source =
      colorFilter === 'both'
        ? pool
        : pool.filter((e) => /\d+\.\s*\S+$/.test(e[2]) === (colorFilter === 'w'))
    return q
      ? source.filter((e) => normalize(e.join(' ')).includes(q))
      : pack!=='Standard' || shelf || colorFilter !== 'both'
        ? source
        : picks
  }, [term, saved, shelf, colorFilter, custom, side,pack,catalog,extra])
  const moves = useMemo(() => {
    const b = new Chess()
    b.loadPgn(selected[2])
    return b.history({ verbose: true })
  }, [selected])
  const starred = selected[0] === 'Mine' ? custom[side].includes(selected[2]) : saved.includes(selected[2])
  const branches = useMemo(() => {
    if (!explore) return []
    const options = new Map<string, Entry[]>()
    for (const { entry, san } of routes) {
      if (!san[idx] || !moves.slice(0, idx).every((m, i) => m.san === san[i])) continue
      const key = san[idx]
      if (!options.has(key)) options.set(key, [])
      options.get(key)!.push(entry)
    }
    return [...options].sort((a, b) => b[1].length - a[1].length)
  }, [explore, moves, idx])
  const next = moves[idx],
    last = moves[idx - 1]
  const canPlay = next?.color === side
  const done = idx === moves.length
  const explanation = useMemo(() => (next ? explain(next.before, next.lan) : ''), [next])
  function go(i: number) {
    seek(i)
    reveal(false)
    miss(false)
  }
  function start(e: Entry, as: Color = side) {
    select(e)
    orient(as)
    go(0)
    train(false)
  }
  useArrows(
    idx,
    (i) => {
      if (!practice) go(i)
    },
    moves.length,
  )
  useEffect(() => {
    if (!practice || canPlay || done) return
    const timer = setTimeout(() => go(idx + 1), 550)
    return () => clearTimeout(timer)
  }, [idx, practice, canPlay, done, selected, side])
  function play(uci: string) {
    if (uci === next.lan) go(idx + 1)
    else miss(true)
  }
  return (
    <>
      <section className="left">
        <div className="player">
          <span className="avatar max">
            <BookOpen size={20} />
          </span>
          <strong>{selected[1]}</strong>
          <span className="spacer" />
          <span className="tag max">{selected[0]}</span>
        </div>
        <div className="boardBox">
          <Board
            {...prefs}
            fen={last?.after ?? moves[0].before}
            last={last?.lan}
            bookMove={!!last}
            bottom={side}
            arrow={!practice || hint ? next?.lan : undefined}
            move={!done && (!practice || canPlay) ? play : undefined}
          />
        </div>
        <div className="lessonBar">
          {practice ? (
            <button
              className="smallBtn"
              onClick={() => {
                go(0)
                train(false)
              }}
            >
              End practice
            </button>
          ) : (
            <Steps idx={idx} max={moves.length} set={go} />
          )}
          <span>
            {idx} / {moves.length}
          </span>
        </div>
      </section>
      <section className="panel library">
        <div className="row between">
          <h2>Openings</h2>
          <div className="row bookTools">
            <button className="smallBtn" disabled={practice} onClick={() => open(true)}>
              <GitBranch size={15} /> Explore
            </button>
            <button
              className="icon"
              aria-label={starred ? 'Unsave line' : 'Save line'}
              title={starred ? 'Unsave line' : 'Save line'}
              onClick={() => {
                if (selected[0] === 'Mine') {
                  const items = starred
                    ? custom[side].filter((t) => t !== selected[2])
                    : [...custom[side], selected[2]]
                  edit({ ...custom, [side]: items })
                  save('custom-' + side, items)
                  return
                }
                const value = starred ? saved.filter((x) => x !== selected[2]) : [...saved, selected[2]]
                update({ ...sets, [side]: value })
                save('repertoire-' + side, value)
              }}
            >
              <Star size={19} fill={starred ? '#ffcd73' : 'none'} color={starred ? '#ffcd73' : undefined} />
            </button>
          </div>
        </div>
        <div className="sideOptions">
          {(['w', 'b'] as Color[]).map((s) => (
            <button key={s} aria-pressed={side === s} onClick={() => start(selected, s)}>
              <SideIcon side={s} />
              {colorName(s)}
            </button>
          ))}
        </div>
        <div className="lesson">
          <div className="row between">
            <strong>
              {done
                ? 'Line complete'
                : practice
                  ? canPlay
                    ? 'Your move'
                    : 'Opponent’s move'
                  : colorName(next.color) + ' to move'}
            </strong>
            <button className="link" onClick={() => go(0)}>
              <RotateCcw size={14} />
              Restart
            </button>
          </div>
          <p aria-live="polite">
            {done
              ? 'You reached the final position. Replay the line or try another variation.'
              : wrong && !hint
                ? 'That’s a different line. Try again.'
                : practice && !hint
                  ? canPlay
                    ? 'Play the next move from memory.'
                    : 'Watch the reply on the board.'
                  : explanation}
          </p>
          {practice && !done ? (
            <button className="link" disabled={!canPlay} onClick={() => reveal(!hint)}>
              <Lightbulb size={16} />
              {hint ? 'Hide hint' : 'Show hint'}
            </button>
          ) : (
            <button
              className="primary"
              onClick={() => {
                go(0)
                train(true)
              }}
            >
              Practice as {colorName(side)}
            </button>
          )}
        </div>
        {hosted&&<div className="packTabs">
          {['Standard','Gambits','Defenses & systems','All Gold'].map(label=><button key={label} aria-pressed={!shelf&&pack===label} onClick={()=>{choose(label);filter(false);search('');filterColor('both')}}>{label}</button>)}
        </div>}
        <label className="bookSearch">
          <select
            aria-label="Last move by"
            value={colorFilter}
            onChange={(e) => filterColor(e.target.value)}
          >
            <option value="both">Both</option>
            <option value="w">White last</option>
            <option value="b">Black last</option>
          </select>
          <Search size={17} />
          <input
            type="search"
            placeholder="Search openings, moves or ECO"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <div className="row between">
          <h3>
            {!shelf&&pack!=='Standard'?'Gold · '+pack:query || colorFilter !== 'both'
              ? list.length + ' matches'
              : shelf
                ? colorName(side) + ' repertoire'
                : 'Popular lines'}
          </h3>
          <button
            className="link"
            onClick={() => {
              choose('Standard');filter(!shelf)
              search('')
            }}
          >
            {shelf
              ? 'All ' + catalog.length.toLocaleString('en-US') + ' lines'
              : colorName(side) + ' (' + (saved.length + custom[side].length) + ')'}
          </button>
        </div>
        <div className="bookList" aria-busy={term!==query} key={pack+term}>
          {list.slice(0,limit).map((e) => (
            <button key={e.join()} onClick={() => start(e)} aria-pressed={e === selected}>
              <b>{e[0]}</b>
              <div>
                <strong>{e[1]}</strong>
                <span>{practice && e === selected ? 'Practice in progress' : e[2]}</span>
              </div>
            </button>
          ))}
          {list.length>limit&&<button type="button" onClick={()=>extend(v=>v+16)}>Show more openings ({list.length-limit} remaining)</button>}
          {!shelf&&pack!=='Standard'&&!extra.length ? <div className="goldIntro">
            {!member?<><strong>Extended practice · Gold &amp; Diamond</strong><p>Study 18 gambits and 12 other continuations from either side. Standard openings stay free.</p><button className="smallBtn" onClick={plans}>View membership</button></>:failure?<button onClick={()=>{fail(false);retry(attempt+1)}}>Reload Gold lines</button>:<div role="status" className="openingLoad">Loading openings…<i/><i/><i/></div>}
          </div>:!list.length && (
            <p>
              {shelf && !query
                ? 'Use the star to save an opening here.'
                : 'Try “Italian”, “Sicilian” or “B90”.'}
            </p>
          )}
        </div>
      </section>
      {explore && (
        <Modal title="Opening explorer" close={() => open(false)}>
          <div className="branchHead">
            <strong>
              {idx
                ? moves
                    .slice(0, idx)
                    .map((m) => m.san)
                    .join(' ')
                : 'Starting position'}
            </strong>
            <p>
              {idx % 2 ? 'Black' : 'White'} to move · Counts show book lines sharing this move order, not
              game popularity.
            </p>
          </div>
          <div className="routes">
            {branches.map(([san, entries]) => {
              const shortest = entries.reduce((a, b) => (a[2].length <= b[2].length ? a : b))
              return (
                <button
                  key={san}
                  onClick={() => {
                    select(shortest)
                    go(idx + 1)
                  }}
                >
                  <b>{san}</b>
                  <div>
                    <strong>{shortest[1]}</strong>
                    <i style={{ width: (entries.length / branches[0][1].length) * 100 + '%' }} />
                  </div>
                  <span>{entries.length}</span>
                </button>
              )
            })}
            {!branches.length && (
              <p>End of this book line. Go back to try another branch or practice this variation.</p>
            )}
          </div>
          <div className="actions">
            <button disabled={!idx} onClick={() => go(idx - 1)}>
              Back
            </button>
            <button onClick={() => go(0)}>Reset</button>
            <button className="primary" onClick={() => open(false)}>
              View line
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
