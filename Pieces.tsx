import type { Color, PieceSymbol } from 'chess.js'

// Original two-tone Staunton drawings. A single set of paths serves both armies.
export function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  const w = color === 'w',
    ink = w ? '#191924' : '#101018',
    fill = w ? '#fffefd' : '#282832',
    cut = w ? '#191923' : '#e5e4ef',
    shadow = w ? '#d4d4e1' : '#16161e'
  const line = { stroke: cut, strokeWidth: w ? 2.4 : 1.85, fill: 'none' }
  const base = (wide = false) => (
    <>
      <path
        d={
          wide
            ? 'M14 48H50C53 49 56 53 56 57H8C8 53 11 49 14 48Z'
            : 'M16 48H48C51 49 54 53 54 57H10C10 53 13 49 16 48Z'
        }
      />
      <path
        stroke="none"
        fill={shadow}
        d={wide ? 'M11 55.6H54.4L51 50C47 54 37 53 12 53Z' : 'M12 55.6H52L49 50C45 54 35 53 13 53Z'}
      />
      <path d={wide ? 'M15 48H49' : 'M17 48H47'} {...line} />
    </>
  )
  return (
    <svg
      className="piece"
      viewBox="0 0 64 64"
      fill={fill}
      stroke={ink}
      strokeWidth={2.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {type === 'p' && (
        <>
          <path d="M12.5 56C12.5 50.5 15 46 21 43C19.5 40.8 18.5 38.3 18.5 35.3C18.5 29.6 21.8 25.1 26 23.7A9.2 9.2 0 1 1 38 23.7C42.2 25.1 45.5 29.6 45.5 35.3C45.5 38.3 44.5 40.8 43 43C49 46 51.5 50.5 51.5 56Z" />
          <path
            stroke="none"
            fill={shadow}
            d="M38 11Q41 18 34.5 23.8C40 26.8 42 34.8 37 43.4C44 47 45 51 45 52H15L14 54.6H50Q50 48 41 43Q50 29 35.8 23.9Q42.5 18 38 11"
          />
        </>
      )}
      {type === 'r' && (
        <>
          <path d="M11 8H20.4V15.6H27.4V8H36.6V15.6H43.6V8H53V23L46 28V42L50 47V50H14V47L18 42V28L11 23Z" />
          <path stroke="none" fill={shadow} d="M45 10H51.5V22L44.6 27V42L48.7 47H43L39.5 42V28L45 23Z" />
          <path {...line} d="M13 22H51M19 28H45M19 42H45" />
          {base()}
        </>
      )}
      {type === 'n' && (
        <>
          <path d="M17 49C17 43 21 39 27 35C30 33 32 30 32 26L23 30L19 36L12.5 38L7 33L17.5 17L20 10L21 4L29 10C48 10 54 28 52 49Z" />
          <path
            stroke="none"
            fill={shadow}
            d="M30 11.6C47 12 53 28 50.5 48H41Q46 24 30 11.6M31 29C30 38 19 37 18.5 47H23C23 39 35 39 35 26Z"
          />
          <path {...line} d="M32 15C39 19 44 30 42 42M24 29Q33 26 33 22" />
          <path d="M19 22L25 18Q25 23 19 22M12 32L15 30L14 33Z" fill={cut} stroke={cut} strokeWidth="1.1" />
          {base(true)}
        </>
      )}
      {type === 'b' && (
        <>
          <circle cx="32" cy="9" r="5" />
          <path d="M12 50C15 45 24 45 24 39L22 34C18 32 17 28 18.7 24C20.6 19 26 15 32 11C38 15 43.4 19 45.3 24C47 28 46 32 42 34L40 39C40 45 49 45 52 50Z" />
          <path
            stroke="none"
            fill={shadow}
            d="M33 14Q46 29 35 35L34 40Q34 45 41 48L47 47Q37 43 39 38L41 33Q51 26 33 14"
          />
          <path {...line} d="M39 17L31 26M21 34H43M23 39H41M27 34L32 29L37 34" />
          {base(true)}
        </>
      )}
      {type === 'q' && (
        <>
          <path d="M9 17L20 28L19 11L28 26L32 7L36 26L45 11L44 28L55 17L46 40L49 49H15L18 40Z" />
          <path stroke="none" fill={shadow} d="M52 22L45 40L47.5 48H41L39 40Z" />
          <path {...line} d="M17 37Q32 31 47 37M18 42Q32 37 46 42" />
          {[
            [8, 16],
            [19, 10],
            [32, 7],
            [45, 10],
            [56, 16],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3.7" strokeWidth={2.35} />
          ))}
          {base(true)}
        </>
      )}
      {type === 'k' && (
        <>
          <path d="M32 4V16M26.5 9H37.5" stroke={ink} strokeWidth={4.2} />
          <path d="M15 49Q18 41 14 36C-1 17 18 12 26 21Q26 13 32 13Q38 13 38 21C46 12 65 17 50 36Q46 41 49 49Z" />
          <path
            d="M49 19C57 24 51 31 45 35L41 40L42 48H47L45.7 40Q46 38 50 34Q59 22 49 19"
            fill={shadow}
            stroke="none"
          />
          <path {...line} d="M26 21Q31 25 32 35Q33 25 38 21M15 37Q32 31 49 37M17 42Q32 37 47 42" />
          {base(true)}
        </>
      )}
    </svg>
  )
}

export function SideIcon({ side }: { side: Color | 'random' }) {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" strokeLinejoin="round" aria-hidden>
      <path
        d="M5 20.5 6 17l3-1.7L10 10a4.2 4.2 0 1 1 4 0l1 5.3 3 1.7 1 3.5Z"
        stroke={side === 'w' ? '#fcfcff' : '#aaaaba'}
        strokeWidth="1.4"
        fill={side === 'w' ? '#fcfcff' : '#09090f'}
      />
      {side === 'random' && (
        <path
          d="M12 1.95A4.2 4.2 0 0 0 10 10L9 15.3 6 17 5 20.5H12"
          fill="#fcfcff"
          stroke="#fcfcff"
          strokeWidth="1.35"
        />
      )}
    </svg>
  )
}
