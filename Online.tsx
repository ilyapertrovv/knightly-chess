import {RoomStream} from './roomStream'
import {serviceAuth} from './Google'
import { Flair } from './Flair'
import { hosted, SignIn } from './Account'
import { getProfile } from './game'
import { rememberLive } from './fair'
import { ShieldCheck } from 'lucide-react'
import { Sender } from './Inbox'
import { Badge, Jewel } from './Plans'
import { bookLength } from './bookLines'
import { useState, useEffect, useRef, useCallback } from 'react'
import { Chess, type Color } from 'chess.js'
import {
  empty,
  clocks,
  clockName,displayTime,
  other,
  fenAt,
  read,
  save,
  type Config,
  type Match,
  type Times,
  type Line,
} from './game'
import { type Prefs, PlayerStrip, useArrows } from './players'
import { LiveBoard } from './LiveBoard'
import { ModeTabs, ClockSelect, PanelInfo } from './MatchTools'
import { Steps } from './controls'
import { clack } from './sound'

function countryCode(input=''){
 const value=input.trim().toUpperCase()
 if(!value)return ''
 if(value==='USA')return 'US'
 if(value==='UK')return 'GB'
 if(/^[A-Z]{2}$/.test(value))return value
 if(!Intl.DisplayNames)return ''
 const names=new Intl.DisplayNames(['en'],{type:'region',fallback:'none'})
 for(let i=0;i<676;i++){
  const code=String.fromCharCode(65+Math.floor(i/26),65+i%26)
  if(names.of(code)?.toUpperCase()===value)return code
 }
 return ''
}
type Room = Line & {
  quiet?:boolean
  rev?:number
  follow?:boolean
  away?:number|null
  cards?:Partial<Record<Color,{elo:number;country?:string;avatar?:string}>>
  pool?: string
  changes?:Record<Color,{delta:number;after:number;counted:boolean}>
  ratings?: Record<Color, { r: number; n: number }>
  watch?: string
  flairs?: Partial<Record<Color, string>>
  reported?: boolean
  plans: Partial<Record<Color, Prefs['tier']>>
  paused: boolean
  bank: number
  claim: boolean
  side: Color
  code: string
  token: string
  time: number
  times: Times
  elapsed: number
  stamp: number
  offer?: Color
  again?: Color
  id: number
  reason?: string
  chat: { side: Color; text: string;at?:number }[]
}
type Props = {
  cfg: Config
  change: (c: Config) => void
  prefs: Prefs
  review: (m: Match) => void
  archive: (m: Match) => void
}
export function Online({ cfg, change, prefs, review, archive }: Props) {
  const guest = hosted && !getProfile()
  useEffect(() => {
    const invite=read<{code:string;join:boolean}|null>('socialRoom',null)
    if(invite){
      save('socialRoom',null)
      edit(invite.code)
      void act(invite.join?'join':'recover',undefined,invite.code)
      return
    }
    const code = read('recoverRoom', '')
    if (code) {
      save('recoverRoom', '')
      if (!read('room', null)) void act('recover', undefined, code)
      edit(code)
    }
  }, [])
  const [color,seat]=useState('white'),[quiet,silence]=useState(false)
  const [arena,arenaMode]=useState(false)
  const [leaders,results]=useState<{name:string;points:number;games:number}[]>([])
  const [minutes,remain]=useState(0)
  const [rated,setRated]=useState(false)
  const [queue, search] = useState('')
  const searching = useRef(false)
  useEffect(
    () => () => {
      if (searching.current)
        void fetch('/.netlify/functions/knightly?room', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'stop' }),
          keepalive: true,
        }).catch(() => {})
    },
    [],
  )
  const [r, show] = useState<Room>(),
    [code, edit] = useState(''),
    [message, type] = useState(''),
    [error, fail] = useState(''),
    [flip, rotate] = useState(false),
    [pos, seek] = useState<number>(),
    [now, tick] = useState(()=>performance.now())
  const [access, connect] = useState<{ code: string; token: string } | null>(() => read('room', null))
  useEffect(() => {
    if (access) return
    const get = () => {
      const c = read('challengeCode', '')
      if (c) {
        edit(c)
        save('challengeCode', '')
      }
    }
    get()
    window.addEventListener('challengeCode', get)
    return () => window.removeEventListener('challengeCode', get)
  }, [access])
  const [busy, wait] = useState(false)
  const [pollVersion, bump] = useState(0)
  const f = prefs.flags ?? {}
  const multi = prefs.tier === 'Diamond' && f.multi
  const [rooms, remember] = useState(() => read<{ code: string; token: string }[]>('savedRooms', []))
  function switchRoom(keys: typeof access) {
    latest.current++
    reading.current?.abort();paint(undefined)
    seek(undefined)
    show(undefined)
    connect(keys)
    save('room', keys)
    fail('')
    wait(false)
  }
  function keep(list: typeof rooms) {
    remember(list)
    save('savedRooms', list)
  }
  const latest = useRef(0)
  const reading=useRef<AbortController|null>(null)
  const [share,shareCard]=useState(()=>read('shareRoomCard',false))
  const stream=useRef<RoomStream|undefined>(undefined)
  const delays=useRef<number[]>([])
  const [transport,link]=useState('HTTP')
  useEffect(()=>{
    delays.current=[]
    if(!serviceAuth||guest||!access||!r?.players.b||r.result||r.time===11)return
    const socket=stream.current=new RoomStream()
    const reconnect=setInterval(()=>{
      if(!document.hidden&&navigator.onLine&&!stream.current?.socket)stream.current=new RoomStream()
    },6000)
    return ()=>{clearInterval(reconnect);stream.current?.close();stream.current=undefined}
  },[guest,access?.code,r?.id,r?.players.b,r?.result])
  const [ping,measure]=useState(0)
  const [preview,paint]=useState<{fen:string;uci:string}>()
  const [muted,mute]=useState(false)
  const chatEnd=useRef<HTMLDivElement|null>(null)
  const attachChat=useCallback((el:HTMLDivElement|null)=>{chatEnd.current=el;if(el)el.scrollTop=el.scrollHeight},[])
  useEffect(()=>()=>{latest.current++;reading.current?.abort()},[])
  useEffect(()=>{if(chatEnd.current)chatEnd.current.scrollTop=chatEnd.current.scrollHeight},[r?.chat?.at(-1)?.at,muted])
  function playNow(uci:string){
    if(!r||busy)return
    const board=new Chess(fenAt(r,r.moves.length))
    try{board.move(uci)}catch{fail('Illegal move. Try another square.');return}
    paint({fen:board.fen(),uci})
    void act('move',uci)
  }
  async function act(action: string, uci?: string, recovery?: string) {
    const seq = ++latest.current
    reading.current?.abort()
    const controller=new AbortController()
    reading.current=action==='poll'?controller:null
    const timer=setTimeout(()=>controller.abort(),6500)
    const started=performance.now()
    if (action === 'find') searching.current = true
    if (action !== 'poll') wait(true)
    try {
      const body=JSON.stringify({
          action,
          rated:arena||rated,arena,color,quiet,
          auto: f.claim !== false,
          code: recovery ?? access?.code ?? code.toUpperCase().trim(),
          token: access?.token,
          id: r?.id,
          ply: r?.moves.length,
          uci,
          time: arena&&action==='find'?2:cfg.time,
          text: action==='chat'?message:undefined,
          messageId:action==='chat'?crypto.randomUUID():undefined,
          follow:action==='poll'&&!!r&&!r.result,
          rev:r?.rev,compact:true,
          card:(!r||!r.cards?.[r.side])&&action!=='stop'?(share?{
            country:countryCode(prefs.details?.Country),
            avatar:prefs.avatar&&prefs.avatar.length<24000?prefs.avatar:undefined
          }:{}):undefined,
        })
      const pushed=action==='poll'?await stream.current?.poll(seq,body,controller.signal):undefined
      if(controller.signal.aborted||seq!==latest.current)return
      const sent=performance.now()
      const response=pushed??await fetch('/.netlify/functions/knightly?room',{
        method:'POST',headers:{'Content-Type':'application/json'},body,
        signal: controller.signal,
      })
      const data = await response.json()
      if (seq !== latest.current) return
      const ms=Math.max(1,Math.round(performance.now()-(pushed?started:sent)-(data.waited||0)))
      if(response.ok){
        if(action==='poll')link(pushed?'WebSocket':'HTTP')
        delays.current=[...delays.current.slice(-4),ms]
        measure(ms)
      }
      const samples=[...delays.current].sort((a,b)=>a-b)
      const transit=(samples[Math.floor(samples.length/2)]??ms)/2
      if (data.error) {
        if (action === 'find') {
          search('')
          searching.current = false
        }
        if (response.status === 404) {
          keep(rooms.filter((x) => x.code !== access?.code))
          connect(null)
          save('room', null)
          show(undefined)
        }
        fail(data.error)
        return
      }
      if(action==='standings'){results(data.leaders);remain(data.minutes);return}
      searching.current = !!data.waiting
      if (data.waiting !== undefined) {
        search(data.waiting ? (arena?'Arena':rated?'Rated':'Casual')+' · '+clockName(arena?2:cfg.time) : '')
        fail('')
        return
      }
      search('')
      if(data.unchanged&&(!r||data.id!==r.id||data.rev!==r.rev))return
      const room: Room = { ...empty(), ...(data.unchanged?r:{}), ...data, follow:action==='poll'?!!data.follow:undefined, stamp: performance.now()-Math.min(transit,500) }
      if (!access) {
        const keys = { code: room.code, token: room.token }
        if (multi || room.time === 11) keep([...rooms.filter((x) => x.code !== keys.code), keys])
        save('room', keys)
        connect(keys)
      }
      // A completed board remains available for review or rematch in this view only.
      if (room.result && !r?.result) {
        if (read<{code?:string}>('room',{}).code === room.code) save('room',null)
        if (rooms.some(x=>x.code===room.code)) keep(rooms.filter(x=>x.code!==room.code))
        // Migrate a previously archived result restored by older clients.
        if (!r && action==='poll' && (room.reason==='Aborted'||read<Match[]>('history',[]).some(g=>g.id===room.id && g.result))) {
          rememberLive({...room,checked:Date.now()},false)
          switchRoom(null)
          return
        }
      } else if (!room.result && r?.result && access) {
        save('room',access)
        if (multi || room.time===11) keep([...rooms.filter(x=>x.code!==access.code),access])
      }
      if (r?.id !== room.id || action === 'move') seek(undefined)
      if (action === 'chat') type('')
      if (r?.id !== room.id){type('');mute(false)}
      if (
        r &&
        action === 'poll' &&
        room.moves.length > r.moves.length &&
        room.time === 11 &&
        f.popups !== false &&
        f.moves !== false &&
        !room.result
      )
        window.dispatchEvent(new CustomEvent('knightNotice', { detail: 'Your move in room ' + room.code }))
      if (room.time !== 11) rememberLive({ ...room, checked: Date.now() }, !!room.players.b && !room.result)
      show(room)
      if (action === 'move' && room.time === 11 && !room.result && f.after)
        switchRoom(rooms.find((x) => x.code !== room.code) ?? null)
      fail('')
    } catch {
      if (seq === latest.current)
        fail(
          access
            ? 'Connection interrupted. Reconnecting…'
            : 'Cannot reach the room service. Check your connection.',
        )
    } finally {
      clearTimeout(timer)
      if(action==='move'&&seq===latest.current)paint(undefined)
      if (action !== 'poll' && seq === latest.current) wait(false)
      else if(seq===latest.current)bump((x) => x + 1)
    }
  }
  useEffect(() => {
    if (queue && !busy && !access) {
      const t = setTimeout(() => act('find'), 1100)
      return () => clearTimeout(t)
    }
    if (!hosted || guest || !access || busy) return
    const next=error?1300:!r?25:r.result?(r.again?850:5000):r.follow!==false?35:document.hidden?2400:!r.players.b?850:420
    const t=setTimeout(()=>act('poll'),next)
    return () => clearTimeout(t)
  }, [r, access, busy, error, pollVersion, queue, cfg.time])
  useEffect(()=>{
    if(!access||busy||guest||!hosted)return
    const resume=()=>{if(!document.hidden)void act('poll')}
    window.addEventListener('online',resume)
    document.addEventListener('visibilitychange',resume)
    return ()=>{window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume)}
  },[access,busy,r,guest])
  useEffect(() => {
    const t = setInterval(() => tick(performance.now()), 100)
    return () => clearInterval(t)
  }, [])
  const n = r?.moves.length ?? 0,
    idx = Math.min(pos ?? n, n)
  useArrows(idx, seek, n)
  const match: Match | undefined = r
    ? {
        base: r.base,
        players: r.players,
        id: r.id,
        moves: r.moves,
        side: r.side,
        config: { ...cfg, time: r.time, online: true },
        result: r.result,
        ratingChange:r.changes?.[r.side],
        reason: r.reason,
      }
    : undefined
  useEffect(() => {
    if (match?.result && match.reason !== 'Aborted') {
      void clack('end')
      archive(match)
      if(r?.changes)window.dispatchEvent(new Event('knightlyRating'))
    }
  }, [r?.id, r?.result])
  function leave() {
    keep(rooms.filter((x) => x.code !== access?.code))
    latest.current++
    reading.current?.abort();paint(undefined)
    show(undefined)
    connect(null)
    save('room', null)
    fail('')
    seek(undefined)
  }
  if (!hosted)
    return (
      <section className="panel lobby">
        <h2>Offline edition</h2>
        <ModeTabs cfg={cfg} change={change} />
        <p>Play bots, your coach or a friend on this device. Online play needs a connection.</p>
        <a className="smallBtn" href="https://knightly-chess.embarko.app/" rel="noreferrer" target="_blank">Open Knightly online</a>
      </section>
    )
  if (guest)
    return (
      <section className="panel lobby">
        <h2>Play Online</h2>
        <ModeTabs cfg={cfg} change={change} />
        <p>
          Sign in to create a room or join a friend with an invite code. Players see your Knightly username.
        </p>
        <SignIn />
        <small>Practice, puzzles and game review are free to use as a guest.</small>
      </section>
    )
  if (!r)
    return (
      <section className="panel lobby">
        <h2>Online room</h2>
        {!access &&
          rooms.map((x) => (
            <button key={x.code} className="smallBtn" onClick={() => switchRoom(x)}>
              Resume {x.code}
            </button>
          ))}
        {!queue && <ModeTabs cfg={cfg} change={change} />}
        <p>
          Find a player using the same clock, or invite a friend with a private code.
        </p>
        <details className="fairNotice">
          <summary>
            <ShieldCheck size={16} /> Fair play · No outside help
          </summary>
          Play your own moves. Live games pause Knightly engines. The server checks turns, clocks and legal moves.
        </details>
        {!queue&&!access&&<label className="shareCard"><input type="checkbox" checked={share} onChange={e=>{shareCard(e.target.checked);save('shareRoomCard',e.target.checked)}}/> Share my avatar and country with my opponent</label>}
        {!queue&&!access&&<small>Reconnect within 60 seconds if you lose connection during a live game.</small>}
        {!queue&&!access&&<button className="smallBtn" aria-pressed={arena} onClick={()=>{arenaMode(!arena);if(!arena)void act('standings')}}>{arena?'‹ Standard games':'Hourly tournament arena'}</button>}
        {!queue && !access && !arena && <ClockSelect cfg={cfg} change={change} />}
        {access ? (
          <button onClick={leave}>Forget room</button>
        ) : queue ? (
          <>
            <b role="status">Finding a player · {queue}</b>
            <button disabled={busy} className="smallBtn" onClick={() => act('stop')}>
              Cancel search
            </button>
          </>
        ) : (
          <>
            {arena?<><h3>Hourly arena · 3 min</h3><small>Rated · 2 points for a win, 1 for a draw. Both players must move. Games count toward the hour they start in. Next round in {minutes} min.</small>
            <button className="primary" disabled={busy} onClick={()=>act('find')}>Find arena opponent</button>
            <button className="smallBtn" disabled={busy} onClick={()=>act('standings')}>Refresh standings</button>
            {!leaders.length&&<p>No scores yet this hour.</p>}
            {leaders.map((l,i)=><div className="row between" key={i}><span>{i+1}. {l.name}</span><b>{l.points} pts · {l.games} played</b></div>)}</>:<>
            {cfg.time!==10?<><div className="segmented" aria-label="Match type">
              {['Casual','Rated'].map((label,i)=><button key={label} disabled={busy} className={rated===!!i?'active':''} aria-pressed={rated===!!i} onClick={()=>setRated(!!i)}>{label}</button>)}
            </div>
            <small>{rated?'Knightly Elo changes once both players have moved.':'Casual games leave your Elo unchanged.'}</small>
            <button disabled={busy} className="primary" onClick={()=>act('find')}>{rated?'Find a rated match':'Find a match'}</button>
            </>:<small>Choose a timed clock for matchmaking.</small>}
            <strong>Play a friend · Casual</strong>
            <details><summary>Custom room settings</summary>
            <small>Colors are assigned when your friend joins.</small><label>My color<select value={color} onChange={e=>seat(e.target.value)}><option value="white">White</option><option value="black">Black</option><option value="random">Random</option></select></label>
            <label><input type="checkbox" checked={quiet} onChange={e=>silence(e.target.checked)}/> Disable game chat</label></details>
            <button disabled={busy} className="smallBtn" onClick={() => act('create')}>
              Create room · Casual
            </button>
            <input
              aria-label="Invite code"
              maxLength={12}
              placeholder="Invite code"
              value={code}
              onChange={(e) => edit(e.target.value)}
            />
            <button className="smallBtn" disabled={busy || !code.trim()} onClick={() => act('join')}>
              Join room
            </button>
            <button className="link" disabled={busy} onClick={() => act('recover')} hidden={!code}>
              Reconnect by room code
            </button>
            </>}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    )
  const turn = n % 2 ? 'b' : 'w',
    natural = f.white ? 'w' : r.side,
    bottom = flip ? other(natural) : natural,
    live = !!r.players.b && !r.result
  function strip(side: Color) {
    return (
      <PlayerStrip
        avatar={r!.cards?.[side]?.avatar}
        color={side}
        warning={f.warning !== false}
        badge={
          <>
            {r!.cards?.[side]?.country&&<span className="roomFlag" title={r!.cards[side]!.country} aria-label={r!.cards[side]!.country} role="img">{Array.from(r!.cards[side]!.country!,c=>String.fromCodePoint(127397+c.charCodeAt(0))).join('')}</span>}
            {r!.flairs?.[side] && <Flair symbol={r!.flairs[side]} />}
            {f.badges !== false && <Badge tier={r!.plans?.[side]} />}
          </>
        }
        name={r!.players[side] ? r!.players[side]+((r!.ratings?.[side]?.r??r!.cards?.[side]?.elo)?' ('+(r!.ratings?.[side]?.r??r!.cards?.[side]?.elo)+')':'') : 'Waiting for opponent'}
        base={r!.base}
        played={r!.moves.slice(0, idx)}
        review
        extra={side === r!.side ? 'You' : undefined}
        active={live && turn === side}
        flip={side !== bottom ? () => rotate(!flip) : undefined}
        time={
          clocks[r!.time].min
            ? Math.max(
                0,
                r!.times[side] -
                  (live && turn === side ? r!.elapsed + (r!.paused ? 0 : Math.max(0, now - r!.stamp)) : 0),
              )
            : undefined
        }
      />
    )
  }
  const chat = (
    <>
      <button type="button" className="quietChat" aria-pressed={muted} onClick={()=>mute(!muted)}>{muted?'Show messages':'Hide messages'}</button>
      <div className="roomChat" ref={attachChat} role="log" aria-label="Game chat" hidden={muted}>
        {!r.chat.length&&<small>Say hello to your opponent.</small>}
        {r.chat.map((m, i) => (
          <p key={i} className={m.side===r.side?'mine':undefined}>
            <b>{r.players[m.side]}</b> {m.text}
          </p>
        ))}
      </div>
      {!muted&&!r.result&&<div className="roomPhrases">{['Good luck!', 'Nice move!', 'Good game!'].map(t=><button type="button" key={t} onClick={()=>type(t)}>{t}</button>)}</div>}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy&&!r.result&&message.trim()) act('chat')
        }}
      >
        <input
          placeholder="Message your opponent" autoComplete="off" aria-label="Room message"
          maxLength={240}
          value={message}
          onChange={(e) => type(e.target.value)}
        />
        <button disabled={busy||!message.trim()||!!r.result}>Send</button>
      </form>
    </>
  )
  return (
    <>
      <section className="left">
        {strip(other(bottom))}
        <div className="boardBox">
        <LiveBoard
          key={r.id}
          fastPlay
          daily={r.time === 11}
          queue={live && idx === n && turn !== r.side && !preview ? r.side : undefined}
          {...prefs}
          fen={idx===n&&preview?preview.fen:fenAt(r, idx)}
          bottom={bottom}
          last={idx===n&&preview?preview.uci:r.moves[idx - 1]?.uci}
          bookMove={!!r.result && idx > 0 && idx <= bookLength(r)}
          move={
            live && !r.paused && !busy && idx === n && turn === r.side
              ? playNow
              : undefined
          }
        />
        </div>
        {strip(bottom)}
      </section>
      <section className="panel playing online">
        {live&&<div className="island12" aria-label="Live game status">
         <span>{turn===r.side?'Your clock':'Opponent clock'}</span>
         <b>{clocks[r.time].min?displayTime(Math.max(0,r.times[turn]-r.elapsed-(r.paused?0:Math.max(0,now-r.stamp)))):'∞'}</b>
         <span>{error?'Reconnecting':ping?ping+' ms':transport}</span>
        </div>}
        <div className="row between">
          <h2>{r.pool==='Arena'?'Hourly arena':'Online'}</h2>
          {!!ping&&<span title={transport+' · Server round trip, excluding time waiting for moves'} className={'roomPing '+(ping<150?'strong':ping<350?'fair':'slow')}><i aria-hidden="true"/>{ping} ms</span>}
          {live && (
            <span className="fairNotice" title="Play without engine or outside help">
              <ShieldCheck size={16} /> Fair play
            </span>
          )}
          {clockName(r.time)}
        </div>
        <button
          className="smallBtn roomCode"
          title="Copy code"
          onClick={() =>
            navigator.clipboard.writeText(r.code).catch(() => window.prompt('Room code', r.code))
          }
        >
          {r.pool
            ? r.pool + ' · ' + Math.round(r.ratings!.w.r) + ' vs ' + Math.round(r.ratings!.b.r) + ' · '
            : ''}
          Room · {r.code}
        </button>
        <b>
          {preview ? 'Sending move…' : r.result
            ? r.reason + ' · ' + r.result
            : live
              ? turn === r.side
                ? 'Your move'
                : 'Waiting for opponent'
              : 'Share your code to begin'}
        </b>
        {live&&r.away!=null&&<small role="status" className="roomAway">Opponent disconnected · {Math.max(0,Math.ceil((r.away-Math.max(0,now-r.stamp))/1000))}s to reconnect</small>}
        {r.changes&&<strong role="status">{r.changes[r.side].counted?'Knightly Elo · '+r.changes[r.side].after+' ('+(r.changes[r.side].delta>0?'+':'')+r.changes[r.side].delta+')':'No Elo change · Both players must move'}</strong>}
        {!r.players.b && !r.result && <button className="smallBtn" onClick={()=>act('abort')}>Cancel invitation</button>}
        {error && <small>{error}</small>}
        {r.time === 11 && live && (
          <div>
            {r.claim ? (
              <button className="smallBtn" onClick={() => act('claim')}>
                Claim timeout
              </button>
            ) : turn === r.side ? (
              <button className="smallBtn" disabled={busy || !r.bank} onClick={() => act('vacation')}>
                {r.paused ? 'Resume' : 'Vacation'} · {(r.bank / 86400000).toFixed(1)} days left
              </button>
            ) : r.paused ? (
              'Opponent on vacation'
            ) : null}
          </div>
        )}
        {(multi || r.time === 11) && !r.result && (
          <button
            className="smallBtn"
            disabled={busy}
            onClick={() => {
              if (access && !rooms.some((x) => x.code === access.code)) keep([...rooms, access])
              switchRoom(null)
            }}
          >
            Save & switch rooms
          </button>
        )}
        <PanelInfo
          restricted={!r.result}
          line={r}
          idx={idx}
          set={seek}
          key={r.id}
          lastChat={muted?undefined:r.chat.filter(m=>m.side!==r.side).at(-1)?.at}
          chat={r.players.b&&!r.quiet?chat:undefined}
        />
        {live&&idx!==n&&<button className="smallBtn" onClick={()=>seek(undefined)}>Back to live · {n-idx} {n-idx===1?'move':'moves'} ahead</button>}
        <Steps idx={idx} max={n} set={seek} />
        {r.result && n > 0 && (
          <button className="primary" onClick={() => review(match!)}>
            Game Review
          </button>
        )}
        <div className="actions" inert={busy}>
          {live ? (
            <>
              <button
                disabled={r.offer === r.side}
                onClick={() => {
                  if (f.resign === false || confirm(r.offer ? 'Agree to a draw?' : 'Offer a draw?'))
                    act('draw')
                }}
              >
                {r.offer ? (r.offer === r.side ? 'Offered' : 'Accept draw') : 'Draw'}
              </button>
              {r.offer === other(r.side) && <button onClick={() => act('decline')}>Decline</button>}
              {n < 2 && <button onClick={() => act('abort')}>Abort</button>}
              <button
                onClick={() => {
                  if (f.resign === false || confirm('Resign this game?')) act('resign')
                }}
              >
                Resign
              </button>
            </>
          ) : (
            <>
              {r.result && r.players.b && !r.pool && (
                <button disabled={r.again === r.side} onClick={() => act('rematch')}>
                  {r.again ? (r.again === r.side ? 'Requested' : 'Accept rematch') : 'Rematch'}
                </button>
              )}
              <button onClick={leave}>{r.result?'New game':'Leave room'}</button>
            </>
          )}
        </div>
      </section>
    </>
  )
}
