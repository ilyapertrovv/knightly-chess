import { glow, useCardLayout } from './Motion'
import {
  GripVertical,
  ArrowUp,
  ArrowDown,
  Undo2,
  ArrowDownAZ,
} from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { read, save } from './game'
import { Star, Crosshair, Shapes, LayoutGrid } from 'lucide-react'
import { requiredTier } from './Plans'
import {
  Trophy,
  Zap,
  Brain,
  Puzzle,
  Crown,
  Shield,
  Castle,
  EyeOff,
  ArrowRightLeft,
  GraduationCap,
} from 'lucide-react'
import { extraPages } from './Records'

import { challenges } from './Challenges'

import { trainers } from './Trainers'
import { BookOpen, Swords, Search } from 'lucide-react'

export const sections = [
  'Home',
  'Play',
  'Analyze',
  'Learn',
  'Puzzles',
  'Profile',
] as const
import {labs} from './Extras'
export type Tab =
  | (typeof labs)[number]
  | 'Puzzles'
  | 'Puzzle Rush'
  | 'Defense'
  | 'Patterns'
  | 'Custom Starting Positions'
  | (typeof extraPages)[number]
  | 'Play'
  | 'Home'
  | 'Analysis'
  | 'History'
  | 'Study'
  | 'Learn'
  | 'Openings'
  | 'Train'
  | 'Arena'
  | 'Champions League'
  | (typeof challenges)[number]
  | 'Stats'
  | (typeof trainers)[number]
type Props = { view: (t: Tab) => void; puzzles?: boolean }
const options = [
  ...trainers,
  'Openings',
  'Train',
  'Arena',
  'Champions League',
  ...challenges,
  ...extraPages,
  'Custom Starting Positions',
  'Defense',
  'Patterns',
] as const
const descriptions = [
  'Find the strongest reply to a mistake.',
  'Build and rehearse your White and Black repertoires.',
  'Daily puzzles, defense, patterns and Chess DNA.',
  'Run duels and tournaments with up to 24 bots.',
  'Follow a 16-bot season with promotion and relegation.',
  'Match moves from 178 master positions.',
  'See the next attack from the defender’s seat.',
  'Guess the higher-rated bot from an anonymous game.',
  'Compare an exchange with keeping your piece.',
  'Play out wins and draws against Stockfish.',
  'Build a position or paste a FEN.',
  'Practice defending against early threats.',
  'Identify tactical patterns on the board.',
]
const icons = [
  Zap,
  BookOpen,
  Puzzle,
  Swords,
  Trophy,
  Crown,
  Shield,
  EyeOff,
  ArrowRightLeft,
  Castle,
  LayoutGrid,
  Crosshair,
  Shapes,
]
function Topic({ t }: { t: Tab }) {
  const I =
    icons[options.findIndex((x) => x === t)] ??
    (t === 'Study' ? BookOpen : GraduationCap)
  return <I size={20} strokeWidth={1.7} aria-hidden />
}
export function Hub({ view, puzzles }: Props) {
  const [filter, setFilter] = useState('All')
  const [pins, setPins] = useState(() => read<string[]>('libraryPins', []))
  const [failed, setFailed] = useState(false)
  const puzzleNames: string[] = [
    'Train',
    'Defense',
    'Patterns',
    'Find the Punishment',
    'Invisible Threats',
    'Trade or Keep',
  ]
  const cards = [
    ...(!puzzles?[{name:'Position Simulator',description:'Finish a master game against a surprise engine.',icon:<Swords/>,open:()=>view('Position Simulator'),tier:'Free'},{name:'Opening Coach',description:'Review your opening decisions with Stockfish.',icon:<BookOpen/>,open:()=>view('Opening Coach'),tier:'Free'}]:[]),
    ...(puzzles
      ? [
          {
            name: 'Puzzle Rush',
            description: 'Solve as many tactics as you can in one minute.',
            icon: <Zap />,
            open: () => view('Puzzle Rush'),
            tier: 'Free',
          },
        ]
      : []),
    ...options.flatMap((t, i) =>
      !!puzzles === puzzleNames.includes(t)
        ? [
            {
              name: t === 'Train' ? 'Daily training' : t,
              description: descriptions[i],
              icon: <Topic t={t} />,
              open: () => view(t),
              tier: requiredTier(t),
            },
          ]
        : [],
    ),
    {
      name: 'Knightly Club',
      description: puzzles
        ? 'Pressure simulator and mistake memory.'
        : 'Play your twin, study openings and try the grandmaster quiz.',
      icon: <Brain />,
      open: () => window.dispatchEvent(new Event('openClub')),
      tier: 'Free',
    },
  ]
  const { grid, capture } = useCardLayout()
  const [editing, edit] = useState(false)
  const [drag, mark] = useState<{ source: string; over?: string }>()
  const [undo, notice] = useState<{ old: string[]; text: string }>()
  const timer = useRef<number>(0)
  const preview = useRef<HTMLDivElement>(null)
  function followPointer(x: number, y: number) {
    const node = preview.current
    if (!node) return
    node.style.left = Math.max(8, Math.min(x + 12, innerWidth - 204)) + 'px'
    node.style.top = Math.max(8, y - 54) + 'px'
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const saved = filter === 'Saved'
  const shown = cards.filter(
    (c) =>
      filter === 'All' || (saved ? pins.includes(c.name) : c.tier === 'Free'),
  )
  if (saved) shown.sort((a, b) => pins.indexOf(a.name) - pins.indexOf(b.name))
  const arranging = editing && saved && shown.length > 1
  function change(next: string[], text?: string) {
    capture()
    setPins(next)
    setFailed(!save('libraryPins', next))
    window.clearTimeout(timer.current)
    notice(text ? { old: pins, text } : undefined)
    if (text) timer.current = window.setTimeout(() => notice(undefined), 6500)
  }
  function reorder(names: string[], text: string) {
    // Keep activities belonging to the other library in their existing slots.
    const slots = new Set(names)
    let i = 0
    change(
      pins.map((name) => (slots.has(name) ? names[i++] : name)),
      text,
    )
  }
  function move(source: string, target?: string) {
    const names = shown.map((c) => c.name)
    const to = names.indexOf(target ?? '')
    if (to < 0 || target === source || !names.includes(source)) return
    names.splice(names.indexOf(source), 1)
    names.splice(to, 0, source)
    reorder(names, source + ' moved to ' + (to + 1))
  }
  function at(x: number, y: number) {
    return document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-card]')
      ?.dataset.card
  }
  return (
    <section className="hub library">
      <div className="libraryTop">
        <h1>{puzzles ? 'Puzzles' : 'Learn'}</h1>
        <div
          role="group"
          aria-label="Filter activities"
          className="filterTrack"
        >
          <i
            aria-hidden
            style={{
              transform:
                'translateX(' +
                ['All', 'Free', 'Saved'].indexOf(filter) * 100 +
                '%)',
            }}
          />
          {['All', 'Free', 'Saved'].map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => {
                capture()
                setFilter(f)
                edit(false)
              }}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      {saved && shown.length > 1 && (
        <div className="orderTools">
          <button
            className="smallBtn orderToggle"
            aria-expanded={arranging}
            onClick={() => {
              capture()
              edit(!editing)
            }}
          >
            <i aria-hidden />
            {arranging ? 'Done' : 'Organize'}
          </button>
          {arranging && (
            <button
              className="smallBtn"
              onClick={() =>
                reorder(
                  shown.map((c) => c.name).sort((a, b) => a.localeCompare(b)),
                  'Sorted by name',
                )
              }
            >
              <ArrowDownAZ size={16} /> Sort by name
            </button>
          )}
        </div>
      )}
      {failed && <p role="alert">Changes couldn't be saved on this device.</p>}
      {!shown.length && (
        <div className="noPins">
          <Star />
          <h2>No saved activities yet</h2>
          <p>Select the star on a card to save it here.</p>
          <button className="smallBtn" onClick={() => setFilter('All')}>
            Browse all
          </button>
        </div>
      )}
      <div className="learning" ref={grid}>
        {shown.map(({ name, description, icon, open, tier }, index) => {
          const pinned = pins.includes(name)
          return (
            <div
              className="activity"
              key={name}
              data-card={name}
              data-source={drag?.source === name}
              data-target={drag?.over === name}
            >
              <div className="launchRow">
                <button className="launch" onPointerMove={glow} onClick={open}>
                  <span>{icon}</span>
                  <div>
                    <b>{name}</b>
                    {tier !== 'Free' && <small className={tier}>{tier}</small>}
                    <p>{description}</p>
                  </div>
                </button>
                <button
                  className="pin"
                  title={pinned ? 'Remove from saved' : 'Save on this device'}
                  aria-label={'Save ' + name}
                  aria-pressed={pinned}
                  onClick={() => {
                    const next = pinned
                      ? pins.filter((x) => x !== name)
                      : [...pins, name]
                    change(next, name + (pinned ? ' removed' : ' saved'))
                  }}
                >
                  <Star size={17} fill={pinned ? 'currentColor' : 'none'} />
                </button>
              </div>
              <div
                className="orderTray"
                data-open={arranging}
                aria-hidden={!arranging}
              >
                <div>
                  <button
                    className="handle"
                    tabIndex={arranging ? 0 : -1}
                    aria-label={'Reorder ' + name}
                    title="Drag or use arrow keys"
                    onKeyDown={(e) => {
                      if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
                        e.preventDefault()
                        move(
                          name,
                          shown[index + (e.key === 'ArrowUp' ? -1 : 1)]?.name,
                        )
                      }
                    }}
                    onPointerDown={(e) => {
                      if (e.button !== 0 || !e.isPrimary) return
                      e.currentTarget.setPointerCapture(e.pointerId)
                      followPointer(e.clientX, e.clientY)
                      mark({ source: name })
                    }}
                    onPointerMove={(e) => {
                      if (!e.currentTarget.hasPointerCapture(e.pointerId))
                        return
                      followPointer(e.clientX, e.clientY)
                      const over = at(e.clientX, e.clientY)
                      if (over !== drag?.over) mark({ source: name, over })
                    }}
                    onPointerUp={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId))
                        move(name, at(e.clientX, e.clientY))
                      mark(undefined)
                    }}
                    onLostPointerCapture={() => mark(undefined)}
                  >
                    <GripVertical size={17} /> Drag
                  </button>
                  <button
                    disabled={!arranging || !index}
                    aria-label={'Move ' + name + ' earlier'}
                    onClick={() => move(name, shown[index - 1]?.name)}
                  >
                    <ArrowUp size={17} />
                  </button>
                  <button
                    disabled={!arranging || index === shown.length - 1}
                    aria-label={'Move ' + name + ' later'}
                    onClick={() => move(name, shown[index + 1]?.name)}
                  >
                    <ArrowDown size={17} />
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <div className="carryLabel" aria-hidden ref={preview} hidden={!drag}>
        {drag?.source}
      </div>
      {undo && (
        <div
          className="pinNotice"
          key={undo.text}
          role="status"
          onFocus={() => window.clearTimeout(timer.current)}
          onBlur={() => {
            timer.current = window.setTimeout(() => notice(undefined), 6500)
          }}
        >
          <span>{undo.text}</span>
          <button onClick={() => change(undo.old)}>
            <Undo2 size={16} />
            Undo
          </button>
        </div>
      )}
    </section>
  )
}
