import { bookLength } from './bookLines'
import { BookOpen } from 'lucide-react'
import { Play, Pause, UserRound } from 'lucide-react'
import { Fragment, useState, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Shield,
  Flame,
  Crown,
  Brain,
  Cpu,
  Sparkles,
  UsersRound,
  X,
} from 'lucide-react'
import { type Line, type Mode } from './game'

export const logos = {
  clubBot: UserRound,
  dragon: Shield,
  rodent: Flame,
  max: Crown,
  maia: Brain,
  rated: Cpu,
  style: Sparkles,
  coach: UsersRound,
}
export function Avatar({ mode }: { mode: Mode }) {
  const Icon = logos[mode]
  return (
    <span className={'avatar ' + mode}>
      <Icon size={23} strokeWidth={1.85} />
    </span>
  )
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current!.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="modal">
        <div className="row between">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Steps({ idx, set, max }: { idx: number; set: (n: number) => void; max: number }) {
  const [playing, play] = useState(false)
  useEffect(() => {
    if (!playing) return
    if (idx >= max) {
      play(false)
      return
    }
    const t = setTimeout(() => set(idx + 1), 900)
    return () => clearTimeout(t)
  }, [idx, max, playing])
  const actions: [[string, typeof ChevronLeft, number], ...[string, typeof ChevronLeft, number][]] = [
    ['First position', ChevronsLeft, 0],
    ['Previous move', ChevronLeft, idx - 1],
    ['Next move', ChevronRight, idx + 1],
    ['Last position', ChevronsRight, max],
  ]
  return (
    <div className="steps">
      {actions.map(([title, Icon, to], i) => (
        <Fragment key={title}>
          {i === 2 && (
            <button
              disabled={!max}
              aria-label={playing ? 'Pause replay' : 'Play moves'}
              onClick={() => {
                if (!playing && idx >= max) set(0)
                play(!playing)
              }}
            >
              {playing ? <Pause size={16} /> : <Play size={16} />}
            </button>
          )}
          <button
            key={title}
            aria-label={title}
            title={title}
            onClick={() => {
              play(false)
              set(to)
            }}
            disabled={to < 0 || to > max || idx === to}
          >
            <Icon size={21} />
          </button>
        </Fragment>
      ))}
    </div>
  )
}
export type Grade = {
  name: string
  label: string
  color: string
  loss: number
  best: string
  uci: string
  accuracy: number
}
export function Moves({
  line,
  idx,
  set,
  grades = [],
  showEnginePick = true,
}: {
  line: Line
  idx: number
  set: (pos: number) => void
  grades?: (Grade | undefined)[]
  showEnginePick?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const wrap = ref.current!
    const active = wrap.querySelector<HTMLElement>('.active')
    // Never scroll an ancestor of the notation list, even on a short screen.
    if (!active) {
      wrap.scrollTop = 0
      return
    }
    const top = active.getBoundingClientRect().top - wrap.getBoundingClientRect().top - wrap.clientTop
    const bottom = top + active.offsetHeight
    if (top < -1) wrap.scrollTop += Math.floor(top)
    else if (bottom > wrap.clientHeight + 1) wrap.scrollTop += Math.ceil(bottom - wrap.clientHeight)
  }, [idx, line.moves.length])
  const theory = bookLength(line)
  let offset = line.moves[0]?.color === 'b' ? 1 : 0
  return (
    <div className="moves" ref={ref}>
      {line.moves.length === 0 && <div className="emptyText">Moves will appear here.</div>}
      {Array.from({ length: Math.ceil((line.moves.length + offset) / 2) }, (_, j) => {
        const left = j * 2 - offset
        return (
          <div className="moveRow" key={j}>
            <span>{line.moves[Math.max(0, left)].num}.</span>
            {[left, left + 1].map((i) =>
              line.moves[i] ? (
                <button
                  key={i}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => set(i + 1)}
                  className={idx === i + 1 ? 'active' : ''}
                >
                  {line.moves[i].san}
                  {i < theory && (
                    <span title="Book move" aria-label="Book move" className="bookIcon">
                      <BookOpen size={14} strokeWidth={2.4} />
                    </span>
                  )}
                  {line.moves[i].ms !== undefined && (
                    <small
                      style={{ backgroundSize: Math.min(100, (line.moves[i].ms! / 1000) * 5) + '% 2px' }}
                      className="duration"
                      data-time={(line.moves[i].ms! / 1000).toFixed(1) + 's'}
                      title="Time spent"
                    />
                  )}
                  {grades[i] && (
                    <strong
                      title={grades[i]!.name + (showEnginePick ? ' · Best ' + grades[i]!.best : '')}
                      style={{ color: grades[i]!.color }}
                    >
                      {grades[i]!.label}
                    </strong>
                  )}
                </button>
              ) : (
                <span key={i} />
              ),
            )}
          </div>
        )
      })}
    </div>
  )
}
export function RatingControl({
  value,
  set,
  min,
  max,
  step = 50,
  label = 'Target Elo',
}: {
  value: number
  set: (v: number) => void
  min: number
  max: number
  step?: number
  label?: string
}) {
  return (
    <label className="rangeLabel">
      <span>{label}</span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        value={value}
        step={step}
        onChange={(e) => set(+e.target.value)}
        style={{
          background:
            'linear-gradient(to right,var(--accent) ' +
            ((value - min) / (max - min)) * 100 +
            '%,#383844 0%)',
        }}
      />
      <b>{value}</b>
    </label>
  )
}
