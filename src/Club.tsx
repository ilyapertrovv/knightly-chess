import { useState, useEffect } from 'react'
import { Chess } from 'chess.js'
import {
  Cloud,
  Eye,
  Trophy,
  Settings,
  Shield,
  ChevronRight,
  BookOpen,
  Brain,
  Clock,
  GitFork,
  UserRound,
  RotateCcw,
} from 'lucide-react'
import { Modal } from './controls'
import { Board } from './Board'
import { read, save, type Match } from './game'
import { hosted, SignIn, type Account } from './Account'
import type { Prefs } from './players'
import { Studio, toolsList, type Tool } from './Studio'
import { economy } from './engine'
import { version, installApp, checkRelease } from './install'
import './clubhouse.css'

const tabs = ['Practice', 'Progress', 'Watch', 'Support', 'Settings', 'Admin'] as const
type Panel = (typeof tabs)[number]
type Status = {
  admin: boolean
  claimed: boolean
  paused: boolean
  suspended: boolean
  active?: string
  stamp?: number
  ratings: Record<string, { r: number; n: number }>
  tickets: { kind: string; response?: string }[]
}
type Dashboard = {
  paused: boolean
  members: {
    username: string
    id: number
    blocked: boolean
    plan: string
    until: number
  }[]
  reports: {
    game: string
    side: string
    moves: string
    username: string
    source: string
    result: string
  }[]
  tickets: {
    ticket: number
    username: string
    kind: string
    message: string
  }[]
}
const fields = [
  'history',
  'daily',
  'rushBest',
  'puzzleStats',
  'labSolved',
  'lines',
  'memory',
  'titles',
  'achievements',
]
export async function api(action: string, data: object = {}, path = 'club') {
  const res = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...data }),
    signal: AbortSignal.timeout(12000),
  })
  const info = await res.json()
  if (!res.ok) throw Error(info.error || 'Service unavailable')
  return info
}
function Watch({ prefs }: { prefs: Prefs }) {
  const [input, edit] = useState(''),
    [key, start] = useState(''),
    [error, fail] = useState('')
  const [view, show] = useState<{
    fen: string
    title: string
    last?: string
    result: string
  }>()
  useEffect(() => {
    if (!key) return
    let active = true,
      t: number
    const [code, watch] = key.trim().split('.')
    async function poll() {
      try {
        const data = await api('watch', { code, watch }, 'room')
        if (!active) return
        const b = new Chess()
        data.moves.forEach((m: string) => b.move(m))
        show({
          fen: b.fen(),
          last: data.moves.at(-1),
          title: data.players.w + ' vs ' + data.players.b,
          result: data.result,
        })
        if (!data.result) t = window.setTimeout(poll, 2200)
      } catch (e) {
        if (active) {
          fail((e as Error).message)
          start('')
          show(undefined)
        }
      }
    }
    poll()
    return () => {
      active = false
      clearTimeout(t)
    }
  }, [key])
  return (
    <>
      <p>
        Ask a player to choose Allow spectators, then Copy watch code. Only the board, names and result are
        visible.
      </p>
      {key ? (
        <button
          onClick={() => {
            start('')
            show(undefined)
          }}
        >
          Stop watching
        </button>
      ) : (
        <div className="clubRow">
          <input
            aria-label="Watch code"
            placeholder="Watch code"
            value={input}
            onChange={(e) => edit(e.target.value)}
          />
          <button
            disabled={!input}
            onClick={() => {
              fail('')
              start(input)
            }}
          >
            Watch
          </button>
        </div>
      )}
      {error && <p>{error}</p>}
      {view && (
        <div className="watchOnly">
          <b>
            {view.title} · {view.result || 'Live'}
          </b>
          <Board {...prefs} bottom="w" fen={view.fen} last={view.last} />
        </div>
      )}
    </>
  )
}
function evidence(data: string) {
  const b = new Chess()
  return (JSON.parse(data) as [string, number][])
    .map(
      ([uci, ms], i) =>
        (i % 2 ? '' : i / 2 + 1 + '. ') + b.move(uci).san + ' (' + (ms / 1000).toFixed(1) + 's)',
    )
    .join(' ')
}
export function Club({
  user,
  prefs,
  games,
  close,
  online,
}: {
  user?: Account
  prefs: Prefs
  games: Match[]
  close: () => void
  online: () => void
}) {
  const [panel, set] = useState<Panel>('Practice'),
    [tool, pick] = useState<Tool>(),
    [notice, notify] = useState(''),
    [busy, wait] = useState(false),
    [status, update] = useState<Status>(),
    [dashboard, show] = useState<Dashboard>()
  const [input, edit] = useState(''),
    [diag, include] = useState(false),
    [kind, choose] = useState('Bug'),
    [query, filter] = useState(''),
    [mode, change] = useState(read<string>('workload', 'auto')),
    [title, equip] = useState(read<string>('titles', ''))
  const earned = new Set(read<string[]>('achievements', []))
  if (games.length) earned.add('First finish')
  if (games.some((g) => g.result === (g.side === 'w' ? '1-0' : '0-1') && !g.config.local))
    earned.add('Victor')
  if (read<number[]>('daily', []).length >= 3) earned.add('Puzzle regular')
  if (read<number>('rushBest', 0) >= 5) earned.add('Quick thinker')
  const sync = async () => {
    if (status?.admin) update(await api('status'))
  }
  useEffect(() => {
    sync().catch(() => notify('Connection unavailable. Try reopening Club.'))
  }, [])
  async function run(fn: () => Promise<void>) {
    wait(true)
    notify('')
    try {
      await fn()
    } catch (e) {
      notify((e as Error).message)
    } finally {
      wait(false)
    }
  }
  const admin = (action = 'dashboard', args = {}) =>
    run(async () => {
      if (action !== 'dashboard') await api(action, args)
      show(await api('dashboard', { query }))
      await sync()
    })
  const backup = () =>
    run(async () => {
      const data = Object.fromEntries(fields.map((k) => [k, read(k, null)]).filter(([, v]) => v !== null))
      const stamp = read('cloudVersion', 0)
      const result = await api('sync', { stamp, data })
      save('cloudVersion', result.stamp)
      await sync()
      notify('Cloud save updated.')
    })
  const restore = () =>
    run(async () => {
      const { data, stamp } = await api('load')
      if (!data) throw Error('No cloud save yet.')
      if (
        !confirm(
          'Restore saved progress on this device? Local games are merged. Other matching progress will be replaced.',
        )
      )
        return
      const before = Object.fromEntries(fields.map((k) => [k, read(k, null)]))
      const touched: string[] = []
      for (const k of fields) {
        if (data[k] === undefined) continue
        let value = data[k]
        if (k === 'history')
          value = Array.from(new Map([...games, ...data.history].map((m: Match) => [m.id, m])).values())
            .sort((a, b) => b.id - a.id)
            .slice(0, 50)
        if (!save(k, value)) {
          for (const key of touched) save(key, before[key])
          throw Error('Not enough browser storage.')
        }
        touched.push(k)
      }
      save('cloudVersion', stamp)
      location.reload()
    })
  const labels = [UserRound, GitFork, Brain, Clock, BookOpen, RotateCcw]
  const subtitles = [
    'Play a model of your own habits',
    'Replay a turning point against Stockfish',
    'Identify White in four historic games',
    'Solve a combination against the clock',
    'Save lines and train either color',
    'Retry mistakes from your reviews',
  ]
  return (
    <Modal title={tool || 'Knightly Club'} close={close}>
      <div className="clubhouse">
        {tool ? (
          <>
            <button onClick={() => pick(undefined)}>‹ Practice</button>
            <Studio key={tool} mode={tool} games={games} prefs={prefs} />
          </>
        ) : (
          <>
            <div className="clubTabs">
              {tabs.map((t, i) => {
                if (t === 'Admin' && !status?.admin) return null
                if (t === 'Watch' || t === 'Admin') return null
                const Icon = [Brain, Trophy, Eye, Shield, Settings, Shield][i]
                return (
                  <button
                    key={t}
                    aria-pressed={panel === t}
                    onClick={() => {
                      set(t)
                      notify('')
                      edit('')
                    }}
                  >
                    <Icon size={15} />
                    {t}
                  </button>
                )
              })}
            </div>
            {status?.paused && <p>Maintenance · New online games are paused.</p>}
            {status?.suspended && <p>Online access suspended. Submit an appeal in Support.</p>}
            {notice && <strong role="status">{notice}</strong>}
            <div className="clubStack" inert={busy}>
              {panel === 'Practice' && (
                <>
                  <div className="toolGrid">
                    {toolsList.map((label, i) => {
                      const Icon = labels[i]
                      return (
                        <button key={label} onClick={() => pick(label)}>
                          <Icon size={21} />
                          <span>
                            <b>{label}</b>
                            <small>{subtitles[i]}</small>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </>
              )}
              {panel === 'Progress' && (
                <>
                  <h3>Rated games</h3>
                  <div className="ratingStrip">
                    {['Bullet', 'Blitz', 'Rapid'].map((p) => {
                      const s = status?.ratings[p]
                      return (
                        <div key={p}>
                          {p}
                          <b>{s ? Math.round(s.r) : '—'}</b>
                          <small>{s?.n || 0} games</small>
                        </div>
                      )
                    })}
                  </div>
                  <small>
                    Each pool starts at 1500. Glicko-2 updates after every rated game. Private rooms stay
                    unrated.
                  </small>
                  <h3>My titles</h3>
                  <div className="clubRow">
                    {['', ...earned].map((t) => (
                      <button
                        key={t}
                        aria-pressed={title === t}
                        onClick={() => {
                          equip(t)
                          save('titles', t)
                          window.dispatchEvent(new Event('titleChange'))
                        }}
                      >
                        {t || 'No title'}
                      </button>
                    ))}
                  </div>
                  <small>
                    Finish a game, win against a bot, solve three daily puzzles or complete a Club challenge
                    to collect titles. Your selection appears on Home.
                  </small>
                  <small>Games and training progress stay on this device.</small>
                </>
              )}
              {panel === 'Watch' && (user ? <Watch prefs={prefs} /> : <SignIn />)}
              {panel === 'Support' && (
                <>
                  <h3>Account & data</h3>
                  <details open>
                    <summary>Privacy & data</summary>
                    <p>
                      Guest and signed-in games are stored separately in this browser. Google verifies sign-in. Knightly
                      stores your profile preferences. Export important games before
                      clearing browser storage.
                    </p>
                  </details>
                </>
              )}
              {panel === 'Settings' && (
                <>
                  <h3>Engine performance</h3>
                  <select
                    value={mode}
                    onChange={(e) => {
                      save('workload', e.target.value)
                      change(e.target.value)
                    }}
                  >
                    <option value="auto">Automatic</option>
                    <option value="light">Low power</option>
                    <option value="full">Full performance</option>
                  </select>
                  <p>
                    {economy()
                      ? 'Low power · shorter analysis and smaller hash tables'
                      : 'Full engine budget'}{' '}
                    · Reload to resize existing engines. Rated engine settings stay unchanged.
                  </p>
                  {hosted && (
                    <>
                      <h3>Install & updates</h3>
                      <small>
                        {version} · Knightly checks for updates when open. Save any game before refreshing.
                      </small>
                      <button onClick={() => run(async () => notify(await checkRelease()))}>Check for updates</button>
                      <button onClick={() => run(async () => notify(await installApp()))}>
                        Install Knightly
                      </button>
                    </>
                  )}
                  {status && !status.claimed && (
                    <details>
                      <summary>Owner setup</summary>
                      <p>
                        Bind administration to this signed-in account. Only the site owner has the one-time
                        key.
                      </p>
                      <input
                        type="password"
                        autoComplete="off"
                        placeholder="One-time owner key"
                        value={input}
                        onChange={(e) => edit(e.target.value)}
                      />
                      <button
                        onClick={() =>
                          run(async () => {
                            if (!confirm('Bind this account as the only administrator?')) return
                            await api('claim', { key: input.trim() })
                            edit('')
                            await sync()
                            notify('Admin unlocked.')
                          })
                        }
                      >
                        Activate
                      </button>
                    </details>
                  )}
                </>
              )}
              {panel === 'Admin' && dashboard && (
                <>
                  <button
                    onClick={() => {
                      if (confirm('Change availability for new online games?'))
                        admin('pause', { pause: !dashboard.paused })
                    }}
                  >
                    {dashboard.paused ? 'Reopen games' : 'Pause new games'}
                  </button>
                  <h3>Members</h3>
                  <div className="clubRow">
                    <input placeholder="Username" value={query} onChange={(e) => filter(e.target.value)} />
                    <button onClick={() => admin()}>Search</button>
                  </div>
                  {dashboard.members.map((m) => (
                    <div key={m.id} className="clubRow">
                      <b>{m.username}</b>
                      <span>{m.until > Date.now() ? m.plan : 'Free'}</span>
                      <button
                        onClick={() => {
                          if (confirm('Change online access for ' + m.username + '?'))
                            admin(m.blocked ? 'lift' : 'ban', { target: m.id })
                        }}
                      >
                        {m.blocked ? 'Reinstate' : 'Suspend'}
                      </button>
                      <select
                        aria-label={'Plan for ' + m.username}
                        value=""
                        onChange={(e) => {
                          if (confirm('Change membership for ' + m.username + '?'))
                            admin('plan', {
                              target: m.id,
                              plan: e.target.value,
                            })
                        }}
                      >
                        <option disabled value="">
                          Change plan
                        </option>
                        <option>Free</option>
                        <option value="Gold">Gold · 30 days</option>
                        <option value="Diamond">Diamond · 30 days</option>
                      </select>
                    </div>
                  ))}
                  <h3>Fair play · {dashboard.reports.length} open</h3>
                  <small>Timing and reports are leads. Review the game before taking action.</small>
                  {dashboard.reports.map((r) => (
                    <details key={r.game + r.side + r.source}>
                      <summary>
                        {r.username || 'Player'} · {r.side === 'w' ? 'White' : 'Black'} · {r.source} ·{' '}
                        {r.result}
                      </summary>
                      <p>{evidence(r.moves)}</p>
                      <button
                        onClick={() =>
                          admin('resolve', {
                            game: r.game,
                            side: r.side,
                            dismiss: true,
                          })
                        }
                      >
                        Dismiss
                      </button>{' '}
                      <button onClick={() => admin('resolve', { game: r.game, side: r.side })}>
                        Mark reviewed
                      </button>
                    </details>
                  ))}
                  <h3>Support · {dashboard.tickets.length} open</h3>
                  {dashboard.tickets.map((t) => (
                    <div key={t.ticket}>
                      <b>
                        {t.kind} · {t.username || 'Member'}
                      </b>
                      <p>{t.message}</p>
                      <button
                        onClick={() => {
                          const response = prompt('Reply to this member and close the ticket')
                          if (response) admin('respond', { ticket: t.ticket, response })
                        }}
                      >
                        Reply & close
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
