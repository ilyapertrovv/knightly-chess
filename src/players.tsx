import { clack } from './sound'
import { Material } from './MatchTools'
import type { Ply } from './game'
import { useEffect, useState, type ReactNode } from 'react'
import { UserRound, ArrowDownUp, Clock3, Infinity as Unlimited } from 'lucide-react'
import type { Color } from 'chess.js'
import { Avatar, Modal } from './controls'
import { SideIcon } from './Pieces'
import type { Opening } from './openings'
import { displayTime, type Mode, colorName } from './game'

export type Prefs = {
  skin?:import('./Skins').Skin
  lightSkin?:import('./Skins').Skin
  darkSkin?:import('./Skins').Skin
  homeOrder?:string[]

 elo?:number
  lang?: 'en' | 'hi'
  flags?: Record<string, boolean>
  friends?: string
  hidden?: string[]
  symbol?: string
  tier?: 'Gold' | 'Diamond'

  reduced?: boolean
  hideDaily?: boolean
  hideChat?: boolean
  pieceRevision?: number
  pieces?: 'pearl' | 'classic' | 'marble' | 'walnut' | 'glacier' | 'regal' | 'soft' | 'neo'
  texture?: string
  lightSquare?: string
  darkSquare?: string
  avatar?: string
  details?: Record<string, string>
  flair?: boolean
  helpers?: boolean
  classic?: boolean
  coords: boolean
  dots: boolean
  theme: string
  name: string
}
export const defaultsPrefs: Prefs = {
  coords: true,
  dots: true,
  classic: true,
  theme: 'meadow',
  name: 'You',
}
export function useArrows(idx: number, set: (idx: number) => void, max: number, disabled = false) {
  useEffect(() => {
    function press(e: KeyboardEvent) {
      if (disabled) return
      if (
        document.querySelector('dialog[open]') ||
        /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)
      )
        return
      if (e.key.toLowerCase() === 'f' && !e.metaKey && !e.ctrlKey) {
        document.querySelector<HTMLButtonElement>('main [aria-label="Flip board"]')?.click()
        return
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        set(Math.min(max, Math.max(0, idx + (e.key === 'ArrowLeft' ? -1 : 1))))
      }
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [idx, set, max, disabled])
}
type StripProps = {
  base?: string
  played?: Ply[]
  avatar?: string
  name: string
  color: Color
  opening?: Opening
  mode?: Mode
  active?: boolean
  extra?: ReactNode
  time?: number
  flip?: () => void
  children?: ReactNode
  review?: boolean
  warning?: boolean
  badge?: ReactNode
  thinking?: boolean
}
export function PlayerStrip({
  name,
  color,
  opening,
  mode,
  active,
  extra,
  time,
  flip,
  children,
  review,
  warning = true,
  badge,
  thinking,
  base,
  played,
  avatar,
}: StripProps) {
  const low = warning && active && time !== undefined && time > 0 && time < 15000
  useEffect(() => {
    if (low) void clack('error')
  }, [low])
  const [details, show] = useState(false)
  return (
    <div className="player">
      {avatar ? (
        <img className="avatar" src={avatar} alt="" />
      ) : review ? (
        <span className="avatar neutral">
          <SideIcon side={color} />
        </span>
      ) : mode ? (
        <Avatar mode={mode} />
      ) : (
        <span className="avatar user">
          <UserRound size={22} strokeWidth={2} />
        </span>
      )}
      <div className="identity">
        <div>
          <strong>{name}</strong>
          {badge}
          {extra && <span className={'tag ' + (mode ?? '')}>{extra}</span>}
          {base && played && <Material base={base} moves={played} side={color} />}
          {thinking && (
            <span className="thinking" aria-label="Thinking…">
              •••
            </span>
          )}
        </div>
        {opening && (
          <button title={opening.eco + ' · ' + opening.name} className="opening" onClick={() => show(true)}>
            {opening.name} · {opening.eco}
          </button>
        )}
      </div>
      {opening && details && (
        <Modal title={colorName(color) + '’s opening'} close={() => show(false)}>
          <p>
            <b>
              {opening.eco} · {opening.name}
            </b>
          </p>
          <p>
            This position appeared after {opening.ply.num}
            {color === 'w' ? '.' : '…'} {opening.ply.san}. Each player’s label shows the last named position
            they reached in the Lichess opening database.
          </p>
        </Modal>
      )}
      <div className="spacer" />
      {flip && (
        <button className="icon flip" title="Flip board" aria-label="Flip board" onClick={flip}>
          <ArrowDownUp size={18} />
        </button>
      )}
      {children ?? (
        <span
          className={
            'clock' +
            (active ? ' running' : '') +
            (warning && time !== undefined && time < 15000 ? ' urgent' : '')
          }
        >
          <Clock3 size={18} />
          {time === undefined ? <Unlimited size={25} /> : displayTime(time)}
        </span>
      )}
    </div>
  )
}
