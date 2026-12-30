import { BookOpen } from 'lucide-react'
import { useState } from 'react'
import { Chess } from 'chess.js'
import { book } from './bookLines'
import { read } from './game'
export function OpeningChoice({ value, onChange }: { value: string; onChange: (pgn: string) => void }) {
  const [query, search] = useState('')
  const match = book.find((e) => e[2] === value)
  const saved = [...new Set([...read<string[]>('custom-w', []), ...read<string[]>('custom-b', [])])]
  const usable = (pgn: string) => {
    try {
      const b = new Chess()
      b.loadPgn(pgn)
      return !b.isGameOver()
    } catch {
      return false
    }
  }
  const found = book.filter((e) => e.join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <details className="openingChoice">
      <summary>
        <BookOpen size={15} aria-hidden /> {match ? match[0] + ' · ' + match[1] : value ? 'Custom opening' : 'Starting position'}
      </summary>
      {value && <p>{value}</p>}
      <input
        aria-label="Find opening"
        placeholder="Name, ECO or moves"
        type="search"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div>
        <button onClick={() => onChange('')}>Standard starting position</button>
        {saved
          .filter((p) => p.includes(query) && usable(p))
          .map((p) => (
            <button key={p} onClick={() => onChange(p)}>
              Saved · {p}
            </button>
          ))}
        {found
          .filter((e) => !e[2].includes('#'))
          .slice(0, 60)
          .map(([eco, name, pgn]) => (
            <button
              aria-pressed={pgn === value}
              key={eco + name + pgn}
              onClick={(e) => {
                onChange(pgn)
                e.currentTarget.closest('details')?.removeAttribute('open')
              }}
            >
              {eco} · {name}
              <small>{pgn}</small>
            </button>
          ))}
        {!found.length && <p>No matching book lines.</p>}
        {found.length > 60 && <small>Showing 60 of {found.length}. Type to narrow the list.</small>}
      </div>
    </details>
  )
}
