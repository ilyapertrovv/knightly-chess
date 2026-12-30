import { Recovery } from './Recovery'
import {Updates,useUpdates} from './ActivityCenter'
import {Tickets} from './Tickets'
import {PlayerCard} from './PlayerCard'
import {Relay,LinkDesk} from './Relay'
import { getTools, type Tools } from './OwnerLoader'
import { PlayerSetup, mentors } from './PlayerSetup'
import { ShieldCheck, Radio } from 'lucide-react'
import { cloud } from './Account'
import {empty,newMatch,startTimes} from './game'
import {Extras,decorate,labs} from './Extras'
import { Progress, useBackup } from './Sync'
import { Flair } from './Flair'
import { Club } from './Club'
import { setupInstall } from './install'
import {Social} from './Social'
import { Badge, Jewel, requiredTier } from './Plans'
import { Positions } from './Positions'
import { Preferences } from './Preferences'
import { Lobby, groups, label, type Action } from './Lobby'
import { Puzzle, Bell, Users, Mail, PanelLeft, CircleHelp, LogOut } from 'lucide-react'
import { Blind } from './Blind'
import { Trade } from './Trade'
import { extraPages } from './Records'
import { Endgames } from './Endgames'
import { Challenges, challenges } from './Challenges'
import { Arena } from './Arena'
import { evolve } from './roster'

import type { Config } from './game'
import { Profile } from './Profile'
import { Menu, Search, BarChart3 } from 'lucide-react'
import { Welcome } from './Guides'
import { soundVolume } from './sound'

import { Night } from './Summit'
import {
  hosted,
  SignIn,
  SignOut,
  accountRequest,
  mergeProfile,
  saveAccount,
  Membership,
  type Account,
} from './Account'
import { getProfile, setProfile } from './game'
import { useEffect } from 'react'
import { Dumbbell, Maximize, Minimize } from 'lucide-react'
import { Training } from './Training'
import { Volume2, VolumeX } from 'lucide-react'
import { soundEnabled, setSound } from './sound'
import { useState, useRef, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import {
  History,
  Settings,
  Swords,
  ChartNoAxesCombined,
  UserRound,
  ChevronRight,
  Download,
  FileUp,
  Check,
  Plus,
  BookOpen,
} from 'lucide-react'
import { Openings } from './OpeningLibrary'
import { Library } from 'lucide-react'
import { Analysis, example } from './Analysis'
import { Practice, type Running } from './Practice'
import { Avatar, Modal } from './controls'
import { defaultsPrefs, type Prefs } from './players'
import {
  defaults,
  parseGame,
  read,
  save,
  download,
  type Match,
  type Line,
  opponent,
  clockName,
  rating,
} from './game'
import { SideIcon } from './Pieces'
import './app.css'
import './studio.css'
import './club.css'
import './lab.css'
import './flair.css'
import './polish.css'
import './desk.css'
import './motion.css'
import './skins.css'
import './usability.css'
import './atelier.css'
import './extras12.css'
import {Eclipse} from './Eclipse'
import {QuickThemes,useSkin} from './Skins'
import { House } from 'lucide-react'
import { Hub, type Tab, sections as tabs } from './Hub'
import { trainers, TrainerPage, type Trainer } from './Trainers'

const navIcons = [House, Swords, ChartNoAxesCombined, GraduationCap, Puzzle, UserRound]
import { GraduationCap } from 'lucide-react'

function ImportGame({ load, close }: { load: (g: Line) => void; close: () => void }) {
  const [text, edit] = useState(''),
    [message, error] = useState('')
  const file = useRef<HTMLInputElement>(null)
  function submit(e: FormEvent) {
    e.preventDefault()
    try {
      load(parseGame(text))
    } catch {
      error('Use a finished PGN with legal moves and a result of 1-0, 0-1 or 1/2-1/2.')
    }
  }
  return (
    <Modal title="Import a finished game" close={close}>
      <form onSubmit={submit}>
        <p>Paste a completed game or choose a PGN file. Your game stays in this browser.</p>
        <textarea
          autoFocus
          placeholder={'1. e4 e5 2. Nf3 Nc6 …'}
          aria-label="PGN"
          value={text}
          onChange={(e) => {
            edit(e.target.value)
            error('')
          }}
        />
        <input
          type="file"
          ref={file}
          accept=".pgn,.txt"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            if (f.size > 160000) {
              error('Choose a file with one game under 160 KB.')
              return
            }
            edit(await f.text())
            error('')
          }}
        />
        {message && <div className="warn">{message}</div>}
        <div className="actions">
          <button type="button" onClick={() => file.current?.click()}>
            <FileUp size={17} />
            Choose file
          </button>
          <button className="primary" type="submit" disabled={!text.trim()}>
            Review game
          </button>
        </div>
      </form>
    </Modal>
  )
}
function Root() {
  const [session, load] = useState<{ user?: Account; local?: boolean }>()
  const [error, fail] = useState('')
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let current = true
    accountRequest('session')
      .then((data) => {
        if (!current) return
        setProfile(data.user?.subject)
        load(data)
      })
      .catch((e) => {
        if (current)
          fail(
            e instanceof TypeError || e?.name === 'TimeoutError'
              ? 'Connection interrupted. Check your network and try again.'
              : e.message || 'Account service temporarily unavailable.',
          )
      })
    return () => {
      current = false
    }
  }, [attempt])
  const [customize, custom] = useState(false)
  const current = session?.user
  useEffect(() => {
    if (!current || current.accessError || !current.level) return
    let stopped = false
    const refresh = async () => {
      if (document.hidden) return
      try {
        const state = await cloud(current.subject, 'session')
        if (
          !stopped &&
          Object.keys(state).some((k) => JSON.stringify(state[k]) !== JSON.stringify((current as any)[k]))
        )
          load({ user: { ...current, ...state } })
      } catch {}
    }
    const timer = setInterval(refresh, 90000)
    window.addEventListener('focus', refresh)
    window.addEventListener('knightlyRating', refresh)
    return () => {
      stopped = true
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('knightlyRating', refresh)
    }
  }, [current])
  if (error || (session && !session.user && !session.local))
    return (
      <div className="accountLoading">
        <h2>Connect to Knightly</h2>
        <p role="alert">{error || 'Your session has expired. Reload to sign in.'}</p>
        <button
          className="smallBtn"
          onClick={() => {
            if (!error || error.startsWith('Sign in')) location.reload()
            else {
              fail('')
              retry((x) => x + 1)
            }
          }}
        >
          Try again
        </button>
        <button className="smallBtn" onClick={() => { setProfile(undefined); fail(''); load({local:true}) }}>Continue as guest</button>
      </div>
    )
  if (current?.accessError || (current?.ban && current.ban > Date.now()))
    return (
      <main className="startScreen">
        <div className="playerSetup">
          <h1>{current.accessError ? 'Account verification paused' : 'Account suspended'}</h1>
          <p>{current.accessError || current.reason}</p>
          {!!current.ban && current.ban < 1e14 && <p>Until {new Date(current.ban).toLocaleString()}</p>}
          <button className="primary" onClick={() => location.reload()}>
            Retry
          </button>
          <SignOut />
        </div>
      </main>
    )
  if (current && (!current.profile || !current.level || customize))
    return (
      <PlayerSetup
        user={current}
        cancel={customize ? () => custom(false) : undefined}
        done={(u) => {
          custom(false)
          load({ user: u })
        }}
      />
    )
  if (!session) return <div className="accountLoading"><strong>Knightly</strong><p role="status">Connecting to your account…</p></div>
  return <App customize={() => custom(true)} user={session.user} login={(user) => load({ user })} />
}
function App({
  user,
  login,
  customize,
}: {
  customize: () => void
  user?: Account
  login: (a: Account) => void
}) {
  const [club, showClub] = useState(false)
  useEffect(() => {
    const show = () => showClub(true)
    window.addEventListener('openClub', show)
    return () => window.removeEventListener('openClub', show)
  }, [])
  const [collapsed, collapse] = useState(() => read('compact-nav', false))
  const [gear, setGear] = useState(false),
    [help, setHelp] = useState(false),
    [toast, tell] = useState('')
  useEffect(() => {
    const notice = (e: Event) => tell((e as CustomEvent).detail)
    const dismiss = (e: Event) => {
      if (!(e.target as Element)?.closest?.('.gear')) setGear(false)
    }
    window.addEventListener('knightNotice', notice)
    window.addEventListener('pointerdown', dismiss)
    return () => {
      window.removeEventListener('knightNotice', notice)
      window.removeEventListener('pointerdown', dismiss)
    }
  }, [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => tell(''), 5000)
    return () => clearTimeout(t)
  }, [toast])
  const skipHover=useRef(0)
  const [flyout, setFlyout] = useState<string>()
  const [menu, showMenu] = useState(false),
    [query, search] = useState(''),
    [stats, showStats] = useState(false)
  const sync = useBackup(user)
  const [intro, showIntro] = useState(false)
  function guest() {
    showIntro(false)
  }
  const [welcome, showWelcome] = useState(() => !hosted && !user?.profile && !read('onboarded', false))
  const [volume, adjust] = useState(soundVolume)
  const [focus, zoom] = useState(false)
  const [namespace] = useState(getProfile)
  useEffect(() => {
    const exit = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        zoom(false)
        setGear(false)
      }
      if (
        e.key === '/' &&
        !document.querySelector('dialog[open]') &&
        !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName)
      ) {
        e.preventDefault()
        search('')
        showMenu(true)
      }
    }
    window.addEventListener('keydown', exit)
    return () => window.removeEventListener('keydown', exit)
  }, [])
  const [sound, audio] = useState(soundEnabled)
  const directTournament = !!user?.owner && new URLSearchParams(location.search).has('tournament')
  const [tab, setTab] = useState<Tab>(directTournament ? 'Study' : read('current', null) ? 'Play' : 'Home')
  useEffect(()=>{
    if(document.querySelector('[data-still]')||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const effect=document.querySelector('main.page')?.animate?.([{opacity:.84},{opacity:1}],{duration:145,easing:'ease-out'})
    return ()=>effect?.cancel()
  },[tab])
  const [trainingVersion, refreshTraining] = useState(0)
  useEffect(() => {
    const refresh = () => refreshTraining((x) => x + 1)
    window.addEventListener('clearTraining', refresh)
    return () => window.removeEventListener('clearTraining', refresh)
  }, [])
  const [settingsPage, settings] = useState(0)
  const [tools, installTools] = useState<Tools>()
  const [toolError, failTools] = useState(false)
  useEffect(() => {
    if (!user?.owner) return
    let stopped = false
    getTools()
      .then((t) => {
        if (!stopped) installTools(t)
      })
      .catch(() => {
        if (!stopped) failTools(true)
      })
    return () => {
      stopped = true
    }
  }, [user?.owner])
  const [tournament, broadcast] = useState(directTournament)
  const [modal, open] = useState<'import' | 'prefs' | 'profile' | 'desk' | 'tickets' | 'Friends' | 'Messages' | undefined>(
    location.search === '?owner' && user ? (user.owner ? 'desk' : 'profile') : undefined,
  )
  const [stored, pref] = useState<Prefs>(() =>
    mergeProfile(
      {
        ...defaultsPrefs,
        ...read<Partial<Prefs>>('prefs', { name: user?.name ?? 'You' }),
      },
      user,
    ),
  )
  const tier = user?.trial && user.trial.until > Date.now() ? user.trial.plan : undefined
  const membership = !hosted ? 'Offline' : user ? tier ?? 'Free' : 'Guest'
  const handle = stored.details?.Username?.trim().replace(/^@/, '')
  const sameName = handle && handle.toLowerCase() === stored.name.trim().replace(/^@/, '').toLowerCase()
  const access=user?.access||{}
  const flags={...stored.flags}
  for(const [name,on] of Object.entries(access))if(name.startsWith('flags.')&&!on)flags[name.slice(6)]=false
  const selectedPiece=(!stored.pieceRevision && ['marble','neo'].includes(stored.pieces||''))?'soft':stored.pieces??'soft'
  const setKey='pieces.'+selectedPiece
  const prefs: Prefs = {
    ...stored,flags,flair:access.flair===false?false:stored.flair,avatar:access.avatar===false?undefined:stored.avatar,
    elo: user?.elo,
    tier,
    pieces: access[setKey]===false|| (access[setKey]!==true && hosted && !tier && ['regal', 'glacier'].includes(stored.pieces || '')) ? 'soft' : selectedPiece,
  }
  const f = prefs.flags ?? {}

  useEffect(() => {
    if (
      f.popups === false ||
      f.tournament === false ||
      !read<{ started?: boolean }>('season', {}).started ||
      read('reminded', '') === new Date().toDateString()
    )
      return
    tell('Champions League · Resume your saved tournament in Learn.')
    save('reminded', new Date().toDateString())
  }, [f.tournament, f.popups])
  useEffect(() => {
    if (user?.permanent || !user?.trial || user.trial.until <= Date.now()) return
    const timer = setTimeout(
      () => login({ ...user }),
      Math.min(2000000000, user.trial.until - Date.now() + 5),
    )
    return () => clearTimeout(timer)
  }, [user])
  useEffect(() => {
    zoom(!!f.focus && tab === 'Play')
  }, [tab, f.focus])
  useSkin(prefs.skin,!!f.light)
  useEffect(() => {
    document.body.classList.toggle('noTimes', f.timestamps === false)
    document.body.classList.toggle('noGrades', f.grades === false)
  }, [f.light, f.timestamps, f.grades])
  const [cfg, configure] = useState(() => ({
    ...defaults,
    ...read<Partial<Config>>('config', {}),
    ...(user?.coach ? { mentor: mentors.indexOf(user.coach) } : {}),
  }))
  const [play, run] = useState<Running | undefined>(() => read('current', undefined))
  const [paused, pause] = useState(!!play && !play.match.result)
  const [past, setPast] = useState<Match[]>(() => read('history', []))
  const updates=useUpdates(toast,f.reviews===false?undefined:past[0]?.id)
  const [entry, enter] = useState<'Coach Debate' | 'Opening Novelty Detector'>()
  const [studyLine, setStudyLine] = useState<Line | undefined>(() => (directTournament ? empty() : undefined))
  const [review, setReview] = useState<Line>(() => past[0] ?? example)
  const [version, setVersion] = useState(0)
  const [saveError, storageFail] = useState(false)
  useEffect(() => {
    const show = () => {
      settings(8)
      open('prefs')
    }
    window.addEventListener('knightlyPlans', show)
    return () => window.removeEventListener('knightlyPlans', show)
  }, [])
  const need = requiredTier(tab)
  const feature=tab==='Train'&&stats?'Stats':tab
  const playing=play?.match.config??cfg
  const gameKey='mode.'+(playing.local?'local':playing.online?'online':playing.mode)
  const restricted=(['Opening Coach','Monthly Recap','Play Against Yourself'].includes(tab)&&access.History===false)||(tab==='Analysis Room'&&access.Study===false)||(tab==='Opening Coach'&&access.Openings===false)||(tab==='Play Against Yourself'&&(access.Play===false||access['mode.maia']===false))||access[feature]===false || (tab==='Play'&&access[gameKey]===false)
  const locked = access[feature]!==true && hosted && need !== 'Free' && tier !== 'Diamond' && tier !== need
  const close = () => {
    open(undefined)
    settings(0)
  }
  function openTournament() {
    if (!user?.owner || !tools) {
      open('desk')
      return
    }
    close()
    view('Study')
    setStudyLine(empty())
    broadcast(true)
    setVersion((v) => v + 1)
  }
  const historyDepth=useRef(0)
  const liveGame=useRef(play)
  liveGame.current=play
  useEffect(()=>{
    const initial=tab
    history.replaceState({knight:initial,depth:0},'')
    const pop=(ev:PopStateEvent)=>{
      const state=ev.state
      if(!state?.knight)return
      historyDepth.current=state.depth
      if(state.knight==='Play'&&state.config&&(!liveGame.current||liveGame.current.match.result))configure(state.config)
      close();showMenu(false);setFlyout(undefined);showClub(false)
      view(state.knight,false)
    }
    window.addEventListener('popstate',pop)
    return ()=>window.removeEventListener('popstate',pop)
  },[])
  useEffect(()=>{
    const v=read<Record<string,string>>('visual12',{})
    if(v.theme!==prefs.skin){save('visual12',{scene:v.scene,frame:v.frame,angle:v.angle,tone:v.tone,theme:prefs.skin})}
    decorate()
  },[prefs.skin,namespace])
  const view = (t: Tab, push=true) => {
    if(push&&history.state?.knight!==t)history.pushState({knight:t,depth:++historyDepth.current},'')
    broadcast(false)
    enter(undefined)
    showStats(t === 'Stats')
    setTab(t === 'Stats' ? 'Train' : t)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  function go(t: Action, bot?: 'max' | 'rated' | 'maia') {
    if (t === 'Coach Debate' || t === 'Opening Novelty Detector') {
      view('Analysis')
      enter(t)
      setVersion((v) => v + 1)
      return
    }
    if (t === 'Settings' || t === 'Membership') {
      settings(t === 'Membership' ? 8 : 0)
      open('prefs')
      return
    }
    if (t === 'Play Online' || t === 'Play Bots' || t === 'Coach Mode' || t === 'Pass & Play') {
      if (play && !play.match.result) {
        view('Play')
        return
      }
      if (play) update()
      const c: Config = {
        ...cfg,
        time: cfg.time === 11 ? 6 : cfg.time,
        local: t === 'Pass & Play',
        online: t === 'Play Online',
        startFen: undefined,
        mode: bot ?? (t === 'Coach Mode' ? 'coach' : cfg.mode === 'coach' ? 'maia' : cfg.mode),
      }
      configure(c)
      save('config', c)
      if(history.state?.knight==='Play'&&history.state?.mode!==t)history.pushState({knight:'Play',depth:++historyDepth.current},'')
      view('Play')
      history.replaceState({...history.state,mode:t,config:c},'')
      return
    }
    view(t)
  }
  function update(game?: Running) {
    if (namespace !== getProfile()) return
    run(game)
    if (!save('current', game ?? null)) storageFail(true)
    if (game?.match.result && game.match.moves.length) {
      if (
        !game.match.config.local &&
        !game.match.config.online &&
        game.match.config.mode === 'coach' &&
        f.autosave === false
      ) {
        setReview(game.match)
        return
      }
      const next = evolve(game.match)
      if (next) {
        configure(next)
        save('config', next)
      }
      const archive = [game.match, ...past.filter((m) => m.id !== game.match.id)].slice(0, 50)
      setPast(archive)
      setReview(game.match)
      if (!save('history', archive)) storageFail(true)
    }
  }
  function analyze(g: Line) {
    setStudyLine(undefined)
    setReview(g)
    setVersion(version + 1)
    close()
    view(tab === 'Study' ? 'Study' : 'Analysis')
  }
  function prefsChange(value: Partial<Prefs>) {
    const settings = { ...prefs, ...value }
    pref(settings)
    if (!save('prefs', settings)) storageFail(true)
  }
  if(location.search==='?practice'&&access.Study!==false)return <>
    {!prefs.classic&&<Night/>}
    <div className="practiceTop"><a href="/"><img src="./knight.svg" width="28" alt=""/> Knightly</a><span>Practice broadcast</span><a href="/share.html" target="_blank" rel="noreferrer">Broadcast setup ↗</a></div>
    <main className="page analysis study practiceStudy">
    <Analysis key={version} line={studyLine??empty()} config={defaults} prefs={prefs} study rehearsal openImport={()=>open('import')}/>
    </main>
    {modal==='import'&&<ImportGame close={close} load={g=>{setStudyLine(g);setVersion(v=>v+1);close()}}/>}
  </>
  if (welcome)
    return (
      <Welcome
        example={example}
        prefs={prefs}
        finish={(t) => {
          save('onboarded', true)
          showWelcome(false)
          view(t)
        }}
      />
    )
  const section =
    modal === 'profile'
      ? 'Profile'
      : tab==='Monthly Recap'||tab==='Appearance'?'Profile':tab==='Play Against Yourself'||tab==='Position Simulator'?'Play':tab === 'Home' || tab === 'Play' || tab==='History'
        ? tab
        : (tab === 'Puzzles' || groups.Puzzles.some((x) => x === tab)) && !stats
          ? 'Puzzles'
          : [
                'Study',
                'Analysis',
                'Custom Starting Positions',
                'Analysis Room','Opening Coach',
              ].includes(tab)
            ? 'Analyze'
            : 'Learn'
  const personal = past.filter((m) => !m.config.local)
  const wins = personal.filter((m) => m.result === (m.side === 'w' ? '1-0' : '0-1')).length
  const draws = personal.filter((m) => m.result === '1/2-1/2').length
  return (
    <>
      {prefs.reduced && (
        <style data-still>
          {
            '*{animation:none!important;transition:none!important;scroll-behavior:auto!important}.winBurst{display:none}'
          }
        </style>
      )}
      {!prefs.classic && (!prefs.skin||prefs.skin==='original') && <Night />}
      {user && sync.restore && !modal && (
        <button className="toast" onClick={() => open('profile')}>
          Backup paused · Open Profile
        </button>
      )}
      {toast && (
        <button className="toast" role="status" onClick={() => tell('')}>
          {toast} ×
        </button>
      )}
      {club && (
        <Club
          user={user}
          prefs={prefs}
          games={past}
          close={() => showClub(false)}
          online={() => {
            showClub(false)
            go('Play Bots')
          }}
        />
      )}
      {help && (
        <Modal title="Help & support" close={() => setHelp(false)}>
          {hosted&&<button className="primary" onClick={()=>{setHelp(false);open(user?'tickets':'profile')}}>{user?'Help tickets':'Sign in to open a ticket'}</button>}
          <p>
            Play a bot or create a casual online room. Send the invite code to another signed-in player to
            start.
          </p>
          <p>
            Move by clicking or dragging. Queue a premove during your opponent’s turn. Press Escape to cancel.
            Right-drag for arrows, F to flip, and / to search.
          </p>
          <p>
            Use Analyze to review games or set a custom position. Games and training are saved in this
            browser. Export important games as PGN from History.
          </p>
          <strong>Knightly · Created by Ilya</strong>
          <p>Signed-in players can check cloud backup status in Profile. Guest games stay in this browser.</p>
        </Modal>
      )}
      <header className={focus ? 'focused' : collapsed ? 'rail slim' : 'rail'}>
        <div className="navWrap">
          <button className="brand" onClick={() => view('Home')}>
            <img src="./knight.svg" alt="" />
            <span>Knightly</span>
          </button>
          <button
            className="sideSearch"
            onClick={() => {
              search('')
              showMenu(true)
            }}
            title="Search"
          >
            <Search size={17} />
            <span>Search</span>
            <kbd>/</kbd>
          </button>
          <nav>
            {tabs.map((t, i) => {
              if (prefs.hidden?.includes(t)) return null
              const Icon = navIcons[i]
              const links = t === 'Home' || t === 'Learn' ? [] : groups[t]
              return (
                <div
                  className="navGroup"
                  key={t}
                  data-open={flyout===t}
                  onPointerLeave={()=>setFlyout(old=>old===t?undefined:old)}
                  onBlur={e=>{
                    if(!e.currentTarget.contains(e.relatedTarget))setFlyout(old=>old===t?undefined:old)
                  }}
                  onFocus={e=>{
                    if(e.target.matches(':focus-visible') && links.length)setFlyout(t)
                  }}
                  onPointerEnter={(e) => {
                    if(e.pointerType==='touch'||gear||performance.now()<skipHover.current)return
                    setFlyout(links.length?t:undefined)
                    e.currentTarget.style.setProperty(
                      '--menuY',
                      Math.max(
                        8,
                        Math.min(
                          e.currentTarget.getBoundingClientRect().top,
                          window.innerHeight - links.length * 41 - 30,
                        ),
                      ) + 'px',
                    )
                  }}
                  onKeyDown={(e) => {
                    if(e.key==='Escape'){
                      e.currentTarget.querySelector('button')?.focus()
                      setFlyout(undefined)
                    }
                  }}
                >
                  <button
                    aria-current={t === section ? 'page' : undefined}
                    className={t === section ? 'current' : ''}
                    title={t}
                    aria-label={t}
                    onClick={() => {
                      setFlyout(undefined)
                      t === 'Profile' ? open('profile') : view(t === 'Analyze' ? 'Analysis' : t)
                    }}
                  >
                    <Icon size={20} strokeWidth={1.8} />
                    <span>
                      {prefs.lang === 'hi' ? ['होम', 'खेलें', 'विश्लेषण', 'सीखें', 'पहेलियाँ', 'प्रोफ़ाइल'][i] : t}
                    </span>
                  </button>
                  {!!links.length && flyout===t && (
                    <div className="flyout">
                      {links.map((x) => (
                        <button
                          key={x}
                          onClick={(e) => {
                            setFlyout(undefined)
                            e.currentTarget.blur()
                            go(x)
                          }}
                        >
                          {label(x)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </nav>
          <button className="memberLink" aria-label={`Membership: ${membership}`} title="Membership" onClick={() => go('Membership')}>
            <Badge tier={tier ?? 'Free'} size={20} />
            <span>Membership: <small className="planStatus">{membership}</small></span>
          </button>
          <div className="sideBottom">
            {hosted && !user && <button className="entryGoogle" onClick={()=>showIntro(true)}><UserRound aria-hidden="true" size={17}/> Sign in with Google</button>}
            <div className="sideRecord" role="group" aria-label="Practice record">
              <span>Practice record</span>
              <div>
                {[wins, draws, personal.length - wins - draws].map((value, i) => (
                  <span key={i}>
                    <b>{value}</b>
                    {['Won', 'Drawn', 'Lost'][i]}
                  </span>
                ))}
              </div>
            </div>
            <button
              aria-label="Player profile"
              title="My profile"
              className="sideUser"
              onClick={() => open('profile')}
            >
              {prefs.avatar ? <img src={prefs.avatar} alt="" /> : <UserRound size={20} />}
              <span>
                <b>
                  {prefs.name}
                  {prefs.flair && <Flair symbol={prefs.symbol} />}
                  {f.badges !== false && <Badge tier={tier} />}
                </b>
                {!sameName && <small>{handle ? '@' + handle : 'Edit profile'}</small>}
              </span>
            </button>
          </div>
          <div className="headerActions">
            {hosted&&!user&&<button className="entryMobile" onClick={()=>showIntro(true)}>Sign in</button>}
            <div className="footTools">
              {user&&<><button className="icon" title="Friends" aria-label="Friends" onClick={()=>open('Friends')}><Users size={18}/></button><button className="icon" title="Messages" aria-label="Messages" onClick={()=>open('Messages')}><Mail size={18}/></button></>}
              <button
                className="icon"
                title="Notifications"
                aria-label="Notifications"
                onClick={() => {
                  search('Notifications')
                  showMenu(true)
                }}
              >
                <Bell size={20} />{updates.unread&&<i className="unreadDot" aria-label="Unread updates"/>}

              </button>
            </div>
            <button
              className="icon menuBtn"
              aria-label="Search and menu"
              onClick={() => {
                search('')
                showMenu(true)
              }}
            >
              <Menu size={20} />
            </button>
            <button
              className="icon focusBtn"
              title={focus ? 'Leave focus mode' : 'Focus mode'}
              aria-label={focus ? 'Leave focus mode' : 'Focus mode'}
              onClick={() => zoom(!focus)}
            >
              {focus ? <Minimize size={19} /> : <Maximize size={18} />}
            </button>
            <button
              className="icon"
              aria-label={sound ? 'Mute sounds' : 'Enable sounds'}
              onClick={() => {
                setSound(!sound)
                audio(!sound)
              }}
            >
              {sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </button>
            <div
              className="gear"
              onKeyDown={e=>{if(e.key==='Escape')setGear(false)}}
              onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setGear(false)}}
            >
              <button
                className="icon"
                title="Settings"
                aria-label="Settings"
                aria-expanded={gear}
                onClick={() => { setFlyout(undefined); setGear(!gear) }}
              >
                <Settings size={20} />
              </button>
              {gear && (
                <div className="gearMenu" onClickCapture={()=>{skipHover.current=performance.now()+230}} onClick={() => setGear(false)}>
                  <Eclipse prefs={prefs} update={prefsChange}/>
                  <QuickThemes value={prefs.skin} select={skin=>prefsChange({skin,theme:'meadow',lightSquare:undefined,darkSquare:undefined})}/>
                  <button onClick={()=>view('Appearance')}><PanelLeft/>Appearance</button>
                  <button onClick={() => go('Settings')}>
                    <Settings />
                    All settings
                  </button>
                  <button
                    onClick={() => {
                      settings(3)
                      open('prefs')
                    }}
                  >
                    <PanelLeft />
                    Design &amp; sidebar
                  </button>

                  <button
                    className="collapseRail"
                    onClick={() => {
                      collapse(!collapsed)
                      save('compact-nav', !collapsed)
                    }}
                  >
                    <PanelLeft />
                    {collapsed ? 'Expand' : 'Collapse'}
                  </button>
                  <button onClick={() => showClub(true)}>
                    <Users />
                    Knightly Club
                  </button>
                  <button onClick={() => setHelp(true)}>
                    <CircleHelp />
                    Help & support
                  </button>
                  {user && <SignOut />}
                </div>
              )}
            </div>
            <i />
            <button
              className="profile"
              title="Player profile"
              aria-label="Player profile"
              onClick={() => open('profile')}
            >
              {prefs.avatar ? (
                <img src={prefs.avatar} alt="" />
              ) : user ? (
                user.name.slice(0, 1).toUpperCase()
              ) : (
                <UserRound size={21} strokeWidth={2.2} />
              )}
            </button>
          </div>
        </div>
      </header>
      {tournament && toolError && (
        <button className="smallBtn" onClick={() => location.reload()}>
          Reconnect private tools
        </button>
      )}
      {user?.warning && (
        <div className="notice" role="alert">
          Club warning · {user.warning}
        </div>
      )}
      {tab === 'Home' && user && !focus && (
        <div className="clubStrip" role="group" aria-label="Account tools">
          {user && (
            <button className="ratingLink" title="View profile and rating" onClick={() => open('profile')}>
              <strong>{user.elo} Elo</strong>{user.award && ' · ' + user.award}
            </button>
          )}
          {user?.owner && (
            <button onClick={openTournament}>
              <Radio size={16} />
              Tournament Analysis
            </button>
          )}
          {user?.owner && (
            <button className="adminLink" onClick={() => open('desk')}>
              <ShieldCheck size={17} /> Administrator
            </button>
          )}
        </div>
      )}
      {saveError && (
        <div className="warn">Browser storage is unavailable. Export your game before closing this tab.</div>
      )}
      {!focus &&
        (['Analysis', 'Study'].includes(tab) ||
          ['Train', 'Openings', 'Arena', 'Champions League'].includes(tab)) && (
          <div className="subnav">
            {(['Train', 'Openings', 'Arena', 'Champions League'].includes(tab)
              ? (tab==='Train'&&!stats ? ['Puzzles','Train','Puzzle Rush','Defense'] as const : ['Learn', 'Arena', 'Openings', 'Stats'] as const)
              : (['Analysis', 'Study', 'Custom Starting Positions'] as const)
            ).map((t) => (
              <button key={t} aria-pressed={stats ? t === 'Stats' : t === tab} onClick={() => view(t)}>
                {t === 'Analysis'
                  ? 'Game review'
                  : t === 'Train'
                    ? 'Daily training'
                    : t === 'Custom Starting Positions'
                      ? 'Set position'
                      : t}
              </button>
            ))}
          </div>
        )}
      <main
        className={
          'page ' +
          (tab === 'Study'
            ? 'analysis study'
            : ['Arena', 'Champions League', 'Defense', 'Patterns'].includes(tab)
              ? 'train'
              : tab === 'Home'
                ? 'play landing'
                : tab.toLowerCase())
        }
      >
        {restricted?<section className="panel gate"><ShieldCheck/><h2>Access restricted</h2><p>The club administrator has disabled this feature for your account.</p><button className="primary" onClick={()=>view('Home')}>Return home</button>{tab==='Play'&&access.Play!==false&&!play&&<button className="smallBtn" onClick={()=>{const mode=(['maia','max','rated','coach','style','clubBot','dragon','rodent'] as const).find(m=>access['mode.'+m]!==false);if(mode)configure({...cfg,local:false,online:false,mode})}}>Use available bot</button>}</section>:locked ? (
          <section className="panel gate">
            <Jewel size={38} />
            <h2>{tab}</h2>
            <p>
              Included with {need === 'Gold' ? 'Gold and Diamond' : 'Diamond'}. Your saved progress stays on
              this device.
            </p>
            <button className="primary" onClick={() => go('Membership')}>
              Compare plans
            </button>
            <button className="smallBtn" onClick={() => view('Learn')}>
              Back to Learn
            </button>
          </section>
        ) : tab === 'Home' ? (
          <Lobby prefs={prefs} game={play && !play.match.result ? play.match : undefined} go={go} />
        ) : tab === 'Custom Starting Positions' ? (
          <Positions
            prefs={prefs}
            initial={cfg.startFen}
            active={!!play && !play.match.result}
            play={(startFen) => {
              update()
              const c = {
                ...cfg,
                local: false,
                online: false,
                opening: '',
                startFen,
              }
              configure(c)
              save('config', c)
              view('Play')
            }}
            study={(base) => {
              setStudyLine({
                base,
                moves: [],
                players: { w: 'White', b: 'Black' },
              })
              setVersion(version + 1)
              view('Study')
            }}
          />
        ) : tab === 'Learn' || tab === 'Puzzles' ? (
          <Hub key={tab} view={view} puzzles={tab === 'Puzzles'} />
        ) : tab === 'Bot Blind Test' ? (
          <Blind prefs={prefs} back={() => view('Learn')} review={analyze} />
        ) : tab === 'Trade or Keep' ? (
          <Trade prefs={prefs} back={() => view('Puzzles')} review={analyze} />
        ) : tab === 'Endgame Laboratory' ? (
          <Endgames key={trainingVersion} prefs={prefs} back={() => view('Learn')} />
        ) : tab === 'Champions League' ? (
          <Arena champions key={tab} cfg={cfg} games={past} prefs={prefs} review={analyze} nav={null} />
        ) : challenges.some((c) => c === tab) ? (
          <Challenges
            key={tab}
            mode={tab as (typeof challenges)[number]}
            prefs={prefs}
            back={() => view(tab==='Invisible Threats'?'Puzzles':'Learn')}
          />
        ) : trainers.includes(tab as Trainer) ? (
          <TrainerPage
            key={tab}
            prefs={prefs}
            mode={tab as Trainer}
            back={() => view(groups.Puzzles.some((x) => x === tab) ? 'Puzzles' : 'Learn')}
          />
        ) : tab === 'Train' ||
          tab === 'Puzzle Rush' ||
          tab === 'Arena' ||
          tab === 'Defense' ||
          tab === 'Patterns' ? (
          <Training
            key={tab + String(stats) + trainingVersion}
            arena={tab === 'Arena'}
            initial={
              tab === 'Puzzle Rush' ? 'Rush' : tab === 'Defense' || tab === 'Patterns' ? tab : undefined
            }
            navigate={name=>view(name==='Daily'?'Train':name==='Rush'?'Puzzle Rush':name==='Chess DNA'?'Stats':name)}
            stats={stats} profile={()=>open('profile')}
            prefs={prefs}
            games={past}
            cfg={cfg}
            review={analyze}
          />
        ) : tab === 'Openings' ? (
          <Openings key={String(tier)+String(access.goldLines)} prefs={prefs} member={access.goldLines!==false&&(tier||access.goldLines)?user?.subject:undefined} plans={()=>go('Membership')} />
        ) : labs.some(l=>l===tab) ? (
          <Extras key={tab} tab={tab as typeof labs[number]} prefs={prefs} games={past} review={analyze} subject={user?.subject}
           active={!!play&&!play.match.result} back={()=>historyDepth.current?history.back():view('Home')}
           start={(patch)=>{
            if(play&&!play.match.result)return
            const c:Config={...cfg,...patch,local:false,online:false}
            if(access.Play===false||access['mode.'+c.mode]===false){tell('This game mode is disabled.');return}
            update({match:newMatch(c,prefs.name),times:startTimes(c)})
            pause(false);view('Play')
           }}/>
        ) : tab === 'Play' ? (
          <Practice key={version}
            archive={(m) => {
              const a = [m, ...past.filter((g) => g.id !== m.id)].slice(0, 50)
              save('history', a)
              setPast(a)
              setReview(m)
            }}
            {...{ prefs, cfg, play, update, paused, pause }}
            change={(c) => {
              configure(c)
              save('config', c)
            }}
            review={analyze}
          />
        ) : tab === 'Analysis' || tab === 'Study' ? (
          <Analysis
            key={tab + version}
            tools={user?.owner ? tools : undefined}
            tournament={!!user?.owner && tournament}
            study={tab === 'Study'}
            entry={entry}
            line={tab === 'Study' && studyLine ? studyLine : review}
            prefs={prefs}
            config={(review as Match).config ?? { ...cfg, mode: 'coach' }}
            broadcastPanel={user?.owner?<LinkDesk/>:null} openImport={() => open('import')}
          />
        ) : (
          <section className="panel historyPanel">
            <div className="row between">
              <h2>Game history</h2>
              <button className="smallBtn" onClick={() => open('import')}>
                <FileUp size={16} />
                Import PGN
              </button>
            </div>
            <p>Your last 50 completed practice games are stored in this browser.</p>
            {!past.length ? (
              <div className="noGames">
                <History size={42} strokeWidth={1.6} />
                <h2>No games yet</h2>
                <p>Finish a practice game to save it here.</p>
                <button className="primary" onClick={() => view('Play')}>
                  <Plus size={18} />
                  {play ? 'Back to game' : 'New game'}
                </button>
                <button className="link" onClick={() => analyze(example)}>
                  <BookOpen size={17} />
                  Review an example
                </button>
              </div>
            ) : (
              past.map((m) => (
                <div className="past" key={m.id}>
                  <button onClick={() => analyze(m)}>
                    <Avatar mode={m.config.mode} />
                    <div className="pastInfo">
                      <b>
                        {m.config.online || m.config.local
                          ? m.players.w + ' vs ' + m.players.b
                          : opponent(m.config)}{' '}
                        · {m.config.online ? 'Online' : m.config.local ? 'Local' : rating(m.config)}
                      </b>
                      <span>
                        {new Date(m.id).toLocaleDateString()} · {clockName(m.config.time)} ·{' '}
                        {Math.ceil(m.moves.length / 2)} {m.moves.length <= 2 ? 'move' : 'moves'}
                      </span>
                    </div>
                    <SideIcon side={m.side} />
                    <span
                      className={
                        'outcome ' +
                        (m.result === '1/2-1/2'
                          ? 'draw'
                          : m.result === (m.side === 'w' ? '1-0' : '0-1')
                            ? 'won'
                            : 'lost')
                      }
                    >
                      {m.result === '1/2-1/2'
                        ? 'Draw'
                        : m.result === (m.side === 'w' ? '1-0' : '0-1')
                          ? 'Won'
                          : 'Lost'}
                    </span>
                    <ChevronRight size={18} />
                  </button>
                  <button
                    className="icon"
                    title="Export PGN"
                    aria-label="Export PGN"
                    onClick={() => download(m)}
                  >
                    <Download size={18} />
                  </button>
                </div>
              ))
            )}
          </section>
        )}
      </main>
      {menu && (
        <Modal title="Knightly" close={() => showMenu(false)}>
          <label className="bookSearch">
            <Search size={16} />
            <input
              type="search"
              autoFocus
              aria-label="Search Knightly"
              placeholder="Find a page or activity"
              onKeyDown={(e) => {
                const first = e.currentTarget
                  .closest('dialog')
                  ?.querySelector<HTMLButtonElement>('.menuItems button')
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  first?.focus()
                }
                if (e.key === 'Enter' && query.trim() && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  first?.click()
                }
              }}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <div
            className="menuItems"
            onKeyDown={(e) => {
              const items = Array.from(e.currentTarget.querySelectorAll('button'))
              const i = items.indexOf(e.target as HTMLButtonElement)
              if (!['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft'].includes(e.key) || i < 0) return
              e.preventDefault()
              const offset =
                e.key === 'ArrowUp' ? -2 : e.key === 'ArrowDown' ? 2 : e.key === 'ArrowLeft' ? -1 : 1
              if (i + offset < 0) e.currentTarget.closest('dialog')?.querySelector('input')?.focus()
              else items[Math.min(items.length - 1, i + offset)]?.focus()
            }}
          >
            {[
              'Home',
              'Learn',
              ...labs,
              ...trainers,
              'Custom Starting Positions',
              'Puzzles',
              'Puzzle Rush',
              'Defense',
              'Patterns',
              'Membership',
              ...challenges,
              ...extraPages,
              'Champions League',
              'Arena',
              'Play Online','Play Bots',
              ...(query.trim() ? ['Maia 3', 'Stockfish 19 Max', 'Stockfish Elo'] : []),
              'Coach Mode',
              'Pass & Play',
              'Analysis',
              'Coach Debate',
              'Opening Novelty Detector',
              'Study',
              'Openings',
              'Train',
              'Stats',
              'Game History',
              'Notifications',
              'Settings',
              'Profile',
            ]
              .filter((t) => {
                const aliases: Record<string, string> = {
                  Stats:'chess dna attack defense practice',Arena:'tournament arena', 'Play Against Yourself':'twin', 'Play Online':'custom private game room',
                  Analysis: 'game review import pgn',
                  Train: 'daily puzzle',
                  Study: 'analysis board',
                  'Custom Starting Positions': 'fen board editor',
                  'Game History': 'saved games',
                  Membership: 'gold diamond plans',
                }
                const terms = (t + ' ' + (aliases[t] || '')).toLowerCase()
                return query
                  .trim()
                  .toLowerCase()
                  .split(/\s+/)
                  .every((word) => terms.includes(word))
              })
              .sort(
                (a, b) =>
                  Number(b.toLowerCase().startsWith(query.trim().toLowerCase())) -
                  Number(a.toLowerCase().startsWith(query.trim().toLowerCase())),
              )
              .map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    if (t === 'Notifications') {
                      search(t)
                      return
                    }
                    showMenu(false)
                    if(t==='Settings') go('Settings')
                    else if(t==='Profile') open('profile')
                    else if (t === 'Stats') {
                      view('Stats')
                    } else if (t === 'Game History') view('History')
                    else if (t === 'Maia 3') go('Play Bots', 'maia')
                    else if (t === 'Stockfish 19 Max') go('Play Bots', 'max')
                    else if (t === 'Stockfish Elo') go('Play Bots', 'rated')
                    else go(t === 'Room messages' ? 'Play Online' : (t as Action))
                  }}
                >
                  {t}
                </button>
              ))}
          </div>
          {play && !play.match.result && <p>Finish the current practice game before changing modes.</p>}
          {query === 'Notifications' && (
            <>
              <Updates state={updates}/>
              {user&&<button className="smallBtn" onClick={()=>{showMenu(false);open('Friends')}}>Friends, requests &amp; messages</button>}
            </>
          )}
          {query === 'Notifications' && (
            <p>
              {f.dailyNotice === false
                ? ''
                : read('daily', []).length
                  ? 'Daily progress saved.'
                  : 'Today’s challenge is ready in Train.'}{' '}
              {f.streakNotice !== false && read('daily', []).length > 0
                ? 'Keep your puzzle streak going. '
                : ''}
              {f.league !== false && read('season', null) ? 'Champions League progress saved. ' : ''}
              {past.length && f.reviews !== false ? 'Your latest game is available for review.' : ''}
            </p>
          )}
          {query &&
            past
              .filter((m) => Object.values(m.players).join(' ').toLowerCase().includes(query.toLowerCase()))
              .slice(0, 6)
              .map((m) => (
                <button
                  className="smallBtn"
                  key={m.id}
                  onClick={() => {
                    showMenu(false)
                    analyze(m)
                  }}
                >
                  {m.players.w} · {m.players.b} · {m.result}
                </button>
              ))}
        </Modal>
      )}
      {modal === 'import' && <ImportGame load={analyze} close={close} />}
      {modal === 'prefs' && (
        <Preferences
          initial={settingsPage}
          login={login}
          {...{ prefs, user, sound, volume, close }}
          welcome={() => showWelcome(true)}
          profile={() => open('profile')}
          commit={(p, s, v) => {
            prefsChange(p)
            audio(s)
            adjust(v)
            close()
          }}
        />
      )}
      {intro && (
        <Modal title="Welcome to Knightly" close={guest}>
          <div className="firstVisit">
            <img src="/knight.svg" alt="" width="64" />
            <h2>Play chess and save your progress</h2>
            <p>
              Practice against Maia 3 or play online. Sign in to keep your games and training across devices.
            </p>
            <SignIn />
            <button className="smallBtn" onClick={guest}>
              Continue as guest
            </button>
            <small>Guest progress stays in this browser.</small><div className="policyLinks"><a href="/about/">About Knightly Chess</a><a href="/privacy.html">Privacy policy</a><a href="/terms.html">Terms of service</a></div>
          </div>
        </Modal>
      )}
      {(modal==='Friends'||modal==='Messages')&&user&&<Modal title="Community" close={close}>
        <Social user={user} initial={modal} busyGame={!!(play&&!play.match.result)||!!read('room',null)||access.Play===false||access['mode.online']===false}
          start={(code,join)=>{save('socialRoom',{code,join});close();go('Play Online');setVersion(v=>v+1)}}/>
      </Modal>}
      {modal==='tickets'&&user&&<Modal title="Help tickets" close={close}><Tickets user={user} back={()=>open(user.owner?'desk':'profile')}/></Modal>}
      {modal === 'desk' && user?.owner && (
        <Modal title="Knightly Club" close={close}>
          <button className="smallBtn" onClick={()=>open('tickets')}>Support inbox · Help tickets</button>
          {tools ? (
            <tools.Administrator user={user} close={close} tournament={openTournament} />
          ) : toolError ? (
            <button className="primary" onClick={() => location.reload()}>
              Owner tools unavailable · Retry
            </button>
          ) : (
            <p>Verifying owner access…</p>
          )}
        </Modal>
      )}
      {modal === 'profile' && (
        <Modal
          title={
            user && !user.profile ? 'Set up your profile' : user?.owner ? 'Owner profile' : 'Player profile'
          }
          close={close}
        >
          <div className="medals12"><button className="smallBtn" onClick={()=>{close();view('Appearance')}}>Appearance</button>
          {access.History!==false&&<button className="smallBtn" onClick={()=>{close();view('Monthly Recap')}}>Monthly recap</button>}</div>
          <PlayerCard stats={()=>{close();view('Stats')}} prefs={prefs} user={user} games={access.History===false?[]:personal}
            review={analyze} play={()=>{close();view('Play')}}
            account={<>
          <Membership user={user} />
          {user && (
            <small>
              Signed in as {user.email||user.name} · {user.owner ? 'Administrator' : 'Player'}
            </small>
          )}
          {user && (
            <>
              <strong>
                {user.level} · {user.elo} Elo {user.award && '· ' + user.award}
              </strong>
              <button className="smallBtn" disabled={user.access?.coachChoice===false} onClick={customize}>
                Customize coach & feedback
              </button>
            </>
          )}
          {(!user || user.profile) && <Progress user={user} sync={sync} />}
            </>}
            tools={<div className="cardActions">
          {user&&<><button className="smallBtn" onClick={()=>open('Friends')}>Friends</button><button className="smallBtn" onClick={()=>open('Messages')}>Messages</button></>}
          {user&&<button className="smallBtn" onClick={()=>open('tickets')}>Help tickets</button>}
          {user?.owner && (
            <button className="primary" onClick={() => open('desk')}>
              Administrator
            </button>
          )}
          {user?.owner && (
            <button className="smallBtn" onClick={openTournament}>
              Tournament Analysis
            </button>
          )}
            </div>}>
          <Profile
            key={user?.subject || 'guest'}
            account={user}
            prefs={prefs}
            close={close}
            commit={async (value) => {
              if (user) {
                const next = await saveAccount(user, value)
                login(next)
                prefsChange(mergeProfile(value, next))
              } else prefsChange(value)
            }}
          />
          </PlayerCard>
        </Modal>
      )}
    </>
  )
}
if (hosted) setupInstall()
createRoot(document.getElementById('root')!).render(<Recovery>{/^\/share(?:\.html)?\/?$/.test(location.pathname)?<Relay/>:<Root />}</Recovery>)
