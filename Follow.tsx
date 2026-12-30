import { Chess } from 'chess.js'
import { useEffect, useState, useRef } from 'react'
import { parseGame, type Line } from './game'
type Handle = { getFile: () => Promise<File> }
export function Follow({
  expanded,
  load,
  tracking,
}: {
  expanded?: boolean
  load: (game: Line) => void
  tracking: (state: boolean) => void
}) {
  const [file, watch] = useState<Handle>(),
    [message, report] = useState('')
  const [notation, edit] = useState('')
  const [clocks,snapshot]=useState<{info?:Record<string,{name:string;rating:string;ms:number|null;running:boolean}>,updated:number}>()
  const [now,time]=useState(Date.now)
  const [remote, join] = useState(false)
  useEffect(()=>{
 if(expanded&&new URLSearchParams(location.search).has('live')){tracking(true);join(true);report('Connecting to your broadcast…')}
 },[])
  useEffect(()=>{if(!remote)return;const timer=setInterval(()=>time(Date.now()),500);return()=>clearInterval(timer)},[remote])
  const latest = useRef(load)
  const [behind, setBehind] = useState(0)
  const skip = useRef<() => void>(() => {})
  useEffect(() => {
    if (!remote) return
    let stopped = false,
      timer = 0,
      last: string | undefined,
      link = ''
    let drawn = 0, drawnAt = -Infinity, pending: Line | undefined, delay = 0, inFlight = false
    setBehind(0)
    function draw(jump = false) {
      clearTimeout(delay)
      if (stopped || !pending) return
      const game = pending
      const left = game.moves.length - drawn
      const remaining = drawnAt + 1000 - performance.now()
      if (!jump && left > 0 && remaining > 0) {
        setBehind(left)
        delay = window.setTimeout(() => draw(), Math.ceil(remaining))
        return
      }
      drawn = jump ? game.moves.length : Math.min(drawn + 1, game.moves.length)
      drawnAt = performance.now()
      const more = game.moves.length - drawn
      latest.current(more ? {...game, moves: game.moves.slice(0, drawn), result:'*'} : game)
      setBehind(more)
      if (more) delay = window.setTimeout(() => draw(), 1000)
      else pending = undefined
    }
    skip.current = () => draw(true)
    let refreshQueued = false
    function wake() {
      if (stopped || document.hidden) return
      if (inFlight) refreshQueued = true
      else resume()
    }
    document.addEventListener('knightly-board-update',wake)
    function resume() {
      if (document.hidden || stopped || inFlight) return
      clearTimeout(timer)
      void update()
    }
    document.addEventListener('visibilitychange',resume)
    async function update() {
      refreshQueued = false
      inFlight = true
      let retry = false
      try {
        const response = await fetch('/.netlify/functions/knightly', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'feed' }),
          signal: AbortSignal.timeout(9500),
        })
        if (stopped) return
        if (response.status === 403 || response.status === 401 || response.status === 404) {
          join(false)
          tracking(false)
          report('No active broadcast. Create a link and start sharing first.')
          return
        }
        if (!response.ok) throw Error()
        const data = await response.json()
        if (stopped) return
        if (link && link !== String(data.expires)) {
          join(false)
          tracking(false)
          report('Link replaced. Reconnect to follow the next game.')
          return
        }
        link = String(data.expires)
        snapshot(data)
        const current = data.moves.join(' ')
        if (current !== last) {
          const board = new Chess()
          for (const move of data.moves) board.move(move)
          pending = data.moves.length ? parseGame(board.pgn(), true) : {
            base: board.fen(), moves: [], result:'*', players:{w:'White',b:'Black'}
          }
          const replaced = !!last && !current.startsWith(last + ' ')
          const opening = last === undefined
          last = current
          draw(replaced || (opening && data.moves.length > 2) || data.moves.length - drawn > 5)
          if (!data.moves.length) drawnAt = -Infinity
        }
        report(
          !data.updated?'Start sharing on the game tab.':data.issue==='list'?'Move list missing · Open the game notation.':data.issue==='invalid'?'Move list incomplete · Last verified position shown.':!current
            ? 'Connected · Waiting for moves'
            : Date.now() - data.updated > 30000
              ? 'Signal lost · Position may be out of date. Check the game tab.'
              : 'Extension connected · ' +
                data.moves.length +
                ' half-moves · ' +
                new Date(data.updated).toLocaleTimeString(),
        )
      } catch {
        retry = true
        if (!stopped) report('Connection interrupted. Retrying…')
      }
      inFlight = false
      if (!stopped) timer = window.setTimeout(update, document.hidden ? 12000 : retry ? 3500 : refreshQueued ? 30 : 900)
    }
    void update()
    return () => {
      stopped = true
      clearTimeout(timer)
      clearTimeout(delay)
      document.removeEventListener('visibilitychange',resume)
      document.removeEventListener('knightly-board-update',wake)
      skip.current = () => {}
    }
  }, [remote])
  latest.current = load
  const picker = (window as Window & { showOpenFilePicker?: () => Promise<Handle[]> }).showOpenFilePicker
  useEffect(() => {
    if (!file) return
    let stopped = false,
      previous = '',
      id = 0
    async function update() {
      try {
        const item = await file!.getFile()
        if (item.size > 160000) throw Error()
        const text = await item.text()
        if (stopped) return
        if (text !== previous) {
          const next = parseGame(text, true)
          latest.current(next)
          previous = text
          report('Following · ' + next.moves.length + ' half-moves · ' + new Date().toLocaleTimeString())
        }
      } catch {
        if (!stopped) report('Waiting for a readable PGN. Check file access and game notation.')
      }
      if (!stopped) id = window.setTimeout(update, 950)
    }
    void update()
    return () => {
      stopped = true
      clearTimeout(id)
    }
  }, [file])
  return (
    <>
      {remote&&clocks?.info&&<div className="clockPair">{['white','black'].map(color=>{
 const v=clocks.info![color],age=Math.max(0,now-clocks.updated),seconds=v?.ms==null?null:Math.max(0,Math.ceil((v.ms-(v.running?age:0))/1000))
 return <div key={color} className={v?.running?'ticking':''}><small>{color==='white'?'♙ White':'♟ Black'} {v?.rating&&'· '+v.rating}</small><b>{v?.name||'Player'}</b><strong>{seconds==null?'—':age>30000?'Stale':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}</strong></div>
 })}<small>Estimated clocks · The game site is authoritative.</small></div>}
    {message&&<div role="status" className={'signal '+(/lost|interrupt|replaced|missing|incomplete|No active|Waiting for a readable|Check the notation/.test(message)?'bad':'')}>{message}</div>}
    {remote && behind > 0 && <div className="row between signal" role="status">
      <span>{behind === 1 ? 'Next move in 1 second' : behind + ' moves queued'} · Clocks are live</span>
      <button type="button" className="smallBtn" onClick={() => skip.current()}>Jump to live</button>
    </div>}
    <details className="follow" open={expanded}>
      <summary>
        {remote ? '● Following extension' : file ? '● Following PGN' : 'Connect the extension or a PGN'}
      </summary>
      {!file&&!remote&&<p>Live coaching needs separate event approval. Maia predicts moves. Stockfish grades them.</p>}
      {!file && !remote && (
        <div>
          <b>Tournamnet coach only</b>
          <p>
            <a href="/share.html" target="_blank" rel="noreferrer">
              Create spectator link ↗
            </a>{' '}
            · Start sharing from the extension on the game tab.
          </p>
          <button
            className="primary"
            onClick={() => {
              tracking(true)
              join(true)
              report('Connecting…')
            }}
          >
            Follow extension
          </button>
        </div>
      )}
      {!file && !remote && (
        <details><summary>Enter moves without the extension</summary>
          <label>
            Paste a full move list
            <textarea
              style={{ width: '100%', minHeight: 64 }}
              value={notation}
              placeholder="1. e4 e5 2. Nf3"
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          <button
            className="smallBtn"
            onClick={() => {
              try {
                const next = parseGame(notation, true)
                load(next)
                report('Loaded ' + next.moves.length + ' half-moves.')
              } catch {
                report('Check the notation. Paste the full game from move one.')
              }
            }}
          >
            Load moves
          </button>
          <p>
            For a low-power device, use the{' '}
            <a href="/pocket.html" target="_blank" rel="noreferrer">
              Pocket board
            </a>{' '}
            to record and copy moves without an engine.
          </p>
        </details>
      )}
      {file || remote ? (
        <button
          className="smallBtn"
          onClick={() => {
            join(false)
            watch(undefined)
            tracking(false)
            report('Tracking stopped.')
          }}
        >
          Stop following
        </button>
      ) : picker ? (
        <button
          className="smallBtn"
          onClick={async () => {
            try {
              const [item] = await picker.call(window)
              if (item) {
                tracking(true)
                watch(item)
                report('Opening file…')
              }
            } catch {
              report('No file selected.')
            }
          }}
        >
          Follow local PGN
        </button>
      ) : (
        <label>
          Load position from PGN
          <input
            type="file"
            accept=".pgn,.txt"
            onChange={async (e) => {
              const item = e.target.files?.[0]
              e.target.value = ''
              if (!item) return
              try {
                if (item.size > 160000) throw Error()
                load(parseGame(await item.text(), true))
                report('Position loaded. Select the file again for updates.')
              } catch {
                report('Choose one valid game under 160 KB.')
              }
            }}
          />
        </label>
      )}
    </details></>
  )
}
