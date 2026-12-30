import { useId } from 'react'
import type { PieceSymbol, Color } from 'chess.js'

// Turned profiles with a single light source over the left shoulder.
export function Marble({ type, color, finish }: PieceProps & { finish?: 'walnut' | 'glacier' | 'regal' }) {
  const w = color === 'w',
    id = 'm' + useId().replace(/[^a-z0-9]/gi, '')
  const edge = w ? '#43443d' : '#141615',
    line = w ? '#666860' : '#131513'
  const stops =
    finish === 'walnut'
      ? w
        ? ['#aa7744', '#f4d5a4', '#fff0d0', '#e5bd87', '#ce915d', '#99653f']
        : ['#24100c', '#61301f', '#915032', '#542819', '#33170d', '#1f0f0a']
      : finish === 'glacier'
        ? w
          ? ['#74b2ce', '#d6f2ff', '#fff', '#c7efff', '#9cc5e4', '#619bc0']
          : ['#081429', '#183966', '#44679e', '#213e70', '#112342', '#09192b']
        : finish === 'regal'
          ? w
            ? ['#b67923', '#ffe593', '#fff4c8', '#f8cd69', '#df9d37', '#97601c']
            : ['#150f20', '#402550', '#644080', '#422a58', '#271b36', '#141122']
          : w
            ? ['#b3b4ad', '#fcfcf8', '#ffffff', '#f3f4ef', '#c7c8c1', '#9fa19a']
            : ['#27292a', '#545658', '#686a6b', '#494c4d', '#313335', '#191b1c']
  const shine = w ? 'white' : '#bfc4c6'
  const grooves = { stroke: line, fill: 'none', strokeWidth: 1.5 }
  const base = (
    <>
      <path d="M17 44Q13 46 12 51Q8 52 8 57Q8 59 11 59H53Q56 59 56 57Q56 52 52 51Q51 46 47 44Z" />
      <path d="M12 51H52M9 56H55" {...grooves} />
      <path d="M13 53H49" stroke={shine} strokeWidth="1.3" opacity=".48" />
    </>
  )
  return (
    <svg
      className="piece marble"
      viewBox="0 0 64 64"
      aria-hidden
      stroke={edge}
      strokeWidth={w ? 1.65 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={'url(#' + id + ')'}
    >
      <defs>
        <linearGradient id={id}>
          {stops.map((v, i) => (
            <stop key={i} offset={[0, 0.18, 0.34, 0.59, 0.88, 1][i]} stopColor={v} />
          ))}
        </linearGradient>
        <radialGradient id={id + 'b'} cx=".33" cy=".26" r=".74">
          <stop stopColor={finish ? stops[2] : w ? '#fff' : '#838786'} />
          <stop offset=".6" stopColor={stops[3]} />
          <stop offset="1" stopColor={stops[4]} />
        </radialGradient>
      </defs>
      {type === 'p' && (
        <>
          <path d="M25 32Q26 41 19 46Q14 48 14 52Q11 53 11 57Q11 58 14 58H50Q53 58 53 57Q53 53 50 52Q50 48 45 46Q38 41 39 32Z" />
          <circle cx="32" cy="23" r="10.5" fill={'url(#' + id + 'b)'} />
          <path d="M22 31Q19 31 19 34Q19 36 22 36H42Q45 36 45 34Q45 31 42 31Z" />
          <path d="M14 52H50M20 46H44" {...grooves} />
          <path d="M15 54H43M23 33H38" stroke={shine} opacity=".52" strokeWidth="1.25" />
        </>
      )}
      {type === 'r' && (
        <>
          <path d="M13 8H21V15H28V8H36V15H43V8H51V22L46 27L45 39L48 45H16L19 39L18 27L13 22Z" />
          <path d="M14 22H50M18 27H46M19 39H45" {...grooves} />
          <path d="M17 20H47M21 29H42" stroke={shine} opacity=".4" strokeWidth="1.3" />
          {base}
        </>
      )}
      {type === 'b' && (
        <>
          <path d="M24 34C16 29 15 22 21 16L31 26L34 23L24 13L32 6C37 12 48 17 46 26Q45 31 40 34Q39 39 43 42L48 47H16L21 42Q25 39 24 34Z" />
          <path d="M21 34Q32 31 43 34L42 38Q32 36 22 38Z" />
          <path d="M18 45Q26 43 32 47Q38 43 46 45L56 48L60 55Q50 59 40 56L32 53L24 56Q14 59 4 55L8 48Z" />
          <path d="M7 52Q18 55 32 50Q46 55 57 52" {...grooves} />
          <circle cx="32" cy="6.5" r="3.7" fill={'url(#' + id + 'b)'} />
        </>
      )}
      {type === 'n' && (
        <>
          <path d="M12 48Q15 41 23 36Q32 31 31 22L26 28L19 30L13 37Q10 39 7 36L4 32Q3 30 5 27L16 13L16 5L24 10C42 6 56 22 54 49Z" />
          <path d="M28 11Q49 17 47 47L53 47C55 27 46 12 28 11" fill={w ? '#9fa29a' : '#25272a'} />
          <path
            d="M32 15L37 13M36 18L42 16M40 22L46 20M43 26L49 24M45 31L51 29M46 36L52 34M47 41L52 39M47 46L53 44"
            {...grooves}
          />
          <path d="M16 21L23 17Q22 23 16 21Z" fill={edge} strokeWidth="1" />
          <path d="M9 31L10 29M14 33L12 34M31 23L33 19" {...grooves} />
          <path d="M26 39Q38 31 36 21" stroke={shine} fill="none" opacity=".55" />
          <path d="M11 47H53L56 53L57 58H8Q7 53 11 47Z" />
          <path d="M10 52H55" {...grooves} />
        </>
      )}
      {type === 'q' && (
        <>
          <path d="M17 45L7 17L20 30L19 12L28 27L32 8L36 27L45 12L44 30L57 17L47 45Z" />
          <path d="M14 36Q32 29 50 36L48 41Q32 36 16 41Z" />
          {[
            [7, 16],
            [19, 11],
            [32, 7],
            [45, 11],
            [57, 16],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="4.2" fill={'url(#' + id + 'b)'} />
          ))}
          {base}
        </>
      )}
      {type === 'k' && (
        <>
          <path d="M16 46L13 40C-3 25 10 13 22 19Q32 12 42 19C54 13 67 25 51 40L48 46Z" />
          <path d="M29 17V11H24V6H29V2H35V6H40V11H35V17Z" />
          <path d="M22 19Q31 26 32 37Q33 26 42 19M14 39Q32 34 50 39" {...grooves} />
          <path d="M15 40Q32 35 49 40L48 45Q32 41 16 45Z" />
          {base}
        </>
      )}
    </svg>
  )
}
type PieceProps = { type: PieceSymbol; color: Color }
export function Walnut(props: PieceProps) {
  return <Marble {...props} finish="walnut" />
}
export function Glacier(props: PieceProps) {
  return <Marble {...props} finish="glacier" />
}
export function Regal(props: PieceProps) {
  return <Marble {...props} finish="regal" />
}
