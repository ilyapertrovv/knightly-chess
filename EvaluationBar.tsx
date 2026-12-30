import { useEffect, useState } from 'react'
import { chance, whiteScore, type Eval } from './engine'
import type { Color } from 'chess.js'

// Keep the previous result purely visual. Grading always requires a fresh score.
export function barState(current: Eval | undefined, previous: Eval | undefined, enabled = true) {
  const value = enabled ? (current ?? previous) : undefined
  const fraction = value ? Math.max(0.01, Math.min(0.99, chance(value.cp))) : 0.5
  const label = !value
    ? '–'
    : value.mate !== undefined
      ? whiteScore(value)
      : Math.abs(value.cp) < 5
        ? '0.0'
        : (value.cp > 0 ? '+' : '') + (value.cp / 100).toFixed(1)
  return { fraction, label, pending: enabled && !current, score: value ? whiteScore(value) : '–' }
}
export function EvaluationBar({
  value,
  bottom = 'w',
  enabled = true,
  caption = 'White evaluation',
}: {
  value?: Eval
  bottom?: Color
  enabled?: boolean
  caption?: string
}) {
  const [previous, remember] = useState(value)
  useEffect(() => {
    if (!enabled || value) remember(enabled ? value : undefined)
  }, [value, enabled])
  const { fraction, label, pending, score } = barState(value, previous, enabled)
  const title = enabled ? caption + ' ' + score + (pending ? ' · Updating…' : '') : 'Evaluation off'
  return (
    <div className="evalBar smoothMeter" aria-label={title} role="img" title={title} aria-busy={pending}>
      <div
        style={{
          transformOrigin: bottom === 'w' ? 'bottom' : 'top',
          transform: 'scaleY(' + fraction + ')',
        }}
      />
      <b>{label}</b>
    </div>
  )
}
