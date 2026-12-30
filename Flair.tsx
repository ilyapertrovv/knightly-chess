import { useState } from 'react'
import {
  Crown,
  Zap,
  Sparkles,
  Castle,
  Flag,
  Sun,
  Moon,
  Infinity as Loop,
  Target,
  Flame,
  Leaf,
  Rocket,
  Compass,
  Waves,
  Search,
  Check,
  X,
} from 'lucide-react'
import { Piece } from './Pieces'
import symbols from './flair.json'
const names = [
  'Queen',
  'Knight',
  'Rook',
  'Bishop',
  'Pawn',
  'Lightning',
  'Spark',
  'Castle',
  'Flag',
  'Sun',
  'Moon',
  'Infinity',
  'Target',
  'Flame',
  'Leaf',
  'Rocket',
  'Compass',
  'Wave',
]
const icons = [
  Crown,
  null,
  null,
  null,
  null,
  Zap,
  Sparkles,
  Castle,
  Flag,
  Sun,
  Moon,
  Loop,
  Target,
  Flame,
  Leaf,
  Rocket,
  Compass,
  Waves,
]
const colors = [
  '#ffd06e',
  '#d9e3f3',
  '#d9e3f3',
  '#d9e3f3',
  '#d9e3f3',
  '#ffca52',
  '#ceacff',
  '#9ab9ff',
  '#f8938f',
  '#ffd16a',
  '#aec1ff',
  '#9ce9da',
  '#ff9d92',
  '#ff9559',
  '#a8da76',
  '#85dcff',
  '#9ce5d1',
  '#78bbff',
]
function index(symbol?: string) {
  return Math.max(0, symbol ? symbols.indexOf(symbol) : 0)
}
export function Flair({ symbol }: { symbol?: string }) {
  const i = index(symbol),
    Icon = icons[i]
  return (
    <span
      className="flairIcon"
      style={{ color: colors[i] }}
      role="img"
      aria-label={names[i] + ' flair'}
      title={names[i]}
    >
      {Icon ? (
        <Icon size={20} strokeWidth={2.2} aria-hidden />
      ) : (
        <Piece color="w" type={(['q', 'n', 'r', 'b', 'p'] as const)[i]} />
      )}
    </span>
  )
}
export function FlairPicker({ symbol, select }: { symbol?: string; select: (s: string) => void }) {
  const [query, set] = useState('')
  const active = index(symbol)
  const filtered = names
    .map((name, i) => ({ name, i }))
    .filter(
      ({ name, i }) =>
        name.toLowerCase().includes(query.trim().toLowerCase()) || symbols[i] === query.trim(),
    )
  return (
    <section className="flairBox" aria-label="Choose your flair">
      <div className="flairHeading">
        <span aria-live="polite">
          <Flair symbol={symbol} />
          {names[active]}
        </span>
        <small>Selected flair</small>
      </div>
      <div className="flairSearch">
        <Search aria-hidden size={17} />
        <input
          aria-label="Search flair"
          placeholder="Search flair"
          type="search"
          autoComplete="off"
          value={query}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              if (filtered.length === 1) select(symbols[filtered[0].i])
            } else if (e.key === 'Escape' && query) {
              e.preventDefault()
              e.stopPropagation()
              set('')
            }
          }}
        />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => set('')}>
            <X size={16} />
          </button>
        )}
      </div>
      <div className="flairGrid" role="group" aria-label="Flair options">
        {filtered.map(({ name, i }) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={i === active}
            onClick={() => select(symbols[i])}
          >
            <Flair symbol={symbols[i]} />
            {i === active && (
              <i>
                <Check size={11} strokeWidth={3.5} aria-hidden />
              </i>
            )}
          </button>
        ))}
      </div>
      {!filtered.length && (
        <div className="flairNone" role="status">
          No matching flair.{' '}
          <button type="button" onClick={() => set('')}>
            Show all
          </button>
        </div>
      )}
    </section>
  )
}
