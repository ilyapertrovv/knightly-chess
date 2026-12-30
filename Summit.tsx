import { modes, type Mode } from './game'
const ridge = [
  'M0 88 42 54 65 62 110 15 135 44 151 32 200 85',
  'M0 77 60 51 82 55 105 39 132 58 173 30 200 45',
  'M0 81 60 46 89 58 136 32 165 61 200 40',
]
const fir = (x: number, y: number, h: number) => (
  <path
    key={x}
    transform={`translate(${x} ${y}) scale(${h / 50})`}
    d="M0 0 -6 17 -3 16 -10 31 -5 29 -14 46 -2 44 -2 52 2 52 2 44 14 46 5 29 10 31 3 16 6 17Z"
  />
)
export function Summit({ id }: { id: Mode }) {
  const k = modes.indexOf(id)
  return (
    <svg aria-hidden="true" className="summit" viewBox="0 0 200 100" preserveAspectRatio="none">
      {Array.from({ length: 24 }, (_, i) => (
        <circle
          key={i}
          cx={10 + ((37 * i + 23 * k) % 185)}
          cy={4 + (((i + 4) * (i + 1) + 5 * k) % 44)}
          r={i % 3 === 0 ? 0.95 : 0.55}
          fill="white"
          opacity=".75"
        />
      ))}
      <circle fill="currentColor" opacity=".18" cx={k % 2 ? 119 : 138} cy="43" r="24" />
      <circle fill="#fff9eb" opacity=".85" cx={k % 2 ? 119 : 138} cy="43" r="14" />
      <path d={ridge[k % 3] + 'V100H0Z'} fill="currentColor" opacity=".76" />
      <path d={ridge[k % 3] + 'V100H0Z'} fill="var(--glow)" opacity=".36" />
      {k % 3 === 0 && (
        <path fill="white" opacity=".59" d="M85 41 110 15 135 44 115 31 113 36 107 27 101 35 102 30Z" />
      )}
      <path
        fill="var(--glow)"
        d={
          k % 2
            ? 'M0 78 81 47 126 70 165 56 200 67V100H0Z'
            : 'M0 79 73 59 101 67 137 51 164 61 200 39V100H0Z'
        }
      />
      <g fill="var(--end)" opacity=".75">
        {Array.from({ length: 22 }, (_, i) =>
          fir(85 + i * 6, 72 + Math.sin(i * 0.29) * 10 - ((i * 7 + k) % 14), 30),
        )}
      </g>
      <path d="M0 89 Q100 69 125 83T200 71V100H0Z" fill="var(--end)" />
      <g fill="var(--start)">
        {[153, 168, 180, 192, 199].map((x, i) => fir(x, 82 - ((7 * i + 11 * k) % 21) - i * 7, 32 + i * 9))}
      </g>
    </svg>
  )
}
export function Night() {
  return (
    <svg className="night" aria-hidden="true" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="horizon" x2="0" y2="1">
          <stop stopColor="#090b17" />
          <stop offset=".5" stopColor="#1c1c3e" />
          <stop offset=".78" stopColor="#52407c" />
          <stop offset="1" stopColor="#151429" />
        </linearGradient>
        <radialGradient id="halo">
          <stop stopColor="#ada0ff" stopOpacity=".32" />
          <stop offset="1" stopColor="#706af2" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path fill="url(#horizon)" d="M0 0H1600V900H0Z" />
      <ellipse fill="url(#halo)" cx="260" cy="470" rx="610" ry="480" />
      {Array.from({ length: 300 }, (_, i) => (
        <circle
          key={i}
          fill="white"
          opacity={0.15 + (i % 7) * 0.07}
          cx={(i * 227.31) % 1600}
          cy={60 + ((i * i * 61.42) % 580)}
          r={0.48 + (i % 4) * 0.16}
        />
      ))}
      <path
        fill="#29264c"
        d="M0 415 87 528 117 495 290 661 674 547 1201 665 1450 445 1496 469 1562 396 1600 420V900H0Z"
      />
      <path
        fill="#746593"
        opacity=".32"
        d="M0 415 87 528 12 479 18 502 0 487ZM1450 445 1496 469 1562 396 1600 420 1563 407 1574 441 1554 428 1501 510Z"
      />
      <path fill="#1b1933" d="M0 559 52 517 115 583 138 568 332 740 1224 658 1461 589 1600 494V900H0Z" />
      <path fill="#111327" d="M0 604 110 677 370 714 1000 824 1411 687 1600 598V900H0Z" />
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(1600 0) scale(-1 1)' : ''} fill="#0c0e1d">
          {Array.from({ length: 32 }, (_, j) => fir(j * 14, 580 + j * 4 + Math.sin(j * 16 + i) * 54, 180))}
        </g>
      ))}
      <path fill="#0c0e1d" d="M0 680 333 788 1210 850 1600 683V900H0Z" />
    </svg>
  )
}
