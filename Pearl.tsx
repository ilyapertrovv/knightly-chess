import type { Color, PieceSymbol } from 'chess.js'

// A rounded tournament set. Each silhouette has a flat underside and a lit left shoulder.
export function Pearl({ type, color }: { type: PieceSymbol; color: Color }) {
  const white = color === 'w'
  const edge = white ? '#4a4540' : '#2d2b28'
  const body = white ? '#fffefa' : '#504e49'
  const shade = white ? '#d5d3d0' : '#292829'
  const glint = white ? '#ffffff' : '#666363'
  const detail = white ? edge : '#cac5bd'
  const fine = { fill: 'none', stroke: detail, strokeWidth: 2.1 }
  const shadow = { fill: shade, stroke: 'none' }
  const foot = (wide = false) => (
    <g transform={wide ? 'translate(-3.2 0) scale(1.1 1)' : undefined}>
      <path d="M15 46Q10 48 10 55Q10 57 13 57H51Q54 57 54 55Q54 48 49 46Z" />
      <path {...shadow} d="M12 55Q43 55 47 47Q52 49 52 55Z" />
      <path d="M16 47H48" {...fine} />
    </g>
  )
  return (
    <svg
      className="piece pearl"
      viewBox="0 0 64 64"
      stroke={edge}
      strokeWidth={2.05}
      strokeLinejoin="round"
      strokeLinecap="round"
      fill={body}
      aria-hidden="true"
    >
      {type === 'p' && (
        <>
          <path d="M14 57Q11 57 12 53Q13 47 18 45Q23 42 25 31A10.4 10.4 0 1 1 39 31Q41 42 46 45Q51 47 52 53Q53 57 50 57Z" />
          <path
            {...shadow}
            d="M31 32Q41 28 39 17Q44 25 37 30Q38 41 44 46Q50 49 50 55H16Q42 53 36 44Q33 39 34 33Z"
          />
          <path d="M25 21Q26 16 31 15" stroke={glint} strokeWidth="2.5" fill="none" />
        </>
      )}
      {type === 'r' && (
        <>
          <path d="M13 10H21V18H28V10H36V18H43V10H51V24L45 29V40L49 46H15L19 40V29L13 24Z" />
          <path {...shadow} d="M45 12H49V23L43 28V40L46 45H37Q41 37 40 27L45 22Z" />
          <path {...fine} d="M19 28H45M20 40H44" />
          {foot()}
        </>
      )}
      {type === 'b' && (
        <>
          <path d="M14 47Q24 42 24 36C8 25 25 16 32 10C39 16 56 25 40 36Q40 42 50 47Z" />
          <path {...shadow} d="M32 35Q45 26 36 16Q53 29 38 35Q37 41 44 45H34L32 39Z" />
          <circle cx="32" cy="9" r="4.5" />
          <path {...fine} strokeWidth="3.3" d="M21 20L31 29" />
          <path {...fine} d="M23 36Q32 34 41 36" />
          {foot()}
        </>
      )}
      {type === 'n' && (
        <>
          <path d="M13 47Q13 41 22 36Q31 31 30 25L21 29L15 36Q12 38 9 35L6 31Q5 29 7 26L18 13L17 6Q23 6 27 11C46 10 54 25 51 47Z" />
          <path {...shadow} d="M24 44C46 28 29 14 28 13Q52 13 49 46H21Z" />
          <path
            d="M30 15Q46 19 45 39"
            fill="none"
            stroke={white ? '#99989b' : '#aaa7a6'}
            strokeWidth="2.3"
          />
          <path d="M17 22L23 18Q23 24 17 22Z" fill={detail} stroke="none" />
          <path {...fine} d="M11 30L12 29M29 26L32 22" />
          {foot()}
        </>
      )}
      {type === 'q' && (
        <>
          <path d="M15 46L7 16L21 29L19 12L28 27L32 9L36 27L45 12L43 29L57 16L49 46Z" />
          <path {...shadow} d="M41 34L54 21L47 45H38Z" />
          <path {...fine} d="M14 39Q32 35 50 39" />
          {[
            [7, 16],
            [19, 11],
            [32, 8],
            [45, 11],
            [57, 16],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3.6" strokeWidth="2.3" />
          ))}
          {foot(true)}
        </>
      )}
      {type === 'k' && (
        <>
          <path d="M32 5V18M26 10H38" strokeWidth="4.5" />
          <path d="M15 46Q16 41 12 36C-1 19 16 13 24 22Q32 8 40 22C48 13 65 19 52 36Q48 41 49 46Z" />
          <path {...shadow} d="M49 21Q59 23 50 35Q46 40 47 45H37Q50 31 49 21Z" />
          <path {...fine} d="M24 22Q30 27 32 36Q34 27 40 22M15 39Q32 34 49 39" />
          {foot(true)}
        </>
      )}
    </svg>
  )
}
