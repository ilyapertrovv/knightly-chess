import { useState,useMemo } from 'react'
import { Chess } from 'chess.js'
import { Board } from './Board'
import { PlayerStrip, type Prefs } from './players'
import { colorName, read, save } from './game'
import { clack } from './sound'

import drills from './drills.json'
const basics = [
  [
    'Knight fork',
    'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1',
    'b5c7',
    'The knight checks on e8 and attacks the rook on a8. The king has to move first.',
  ],
  [
    'Knight fork',
    '4k3/8/8/8/1n6/8/8/R3K3 b - - 0 1',
    'b4c2',
    'The king must leave e1, giving the knight time to take the rook on a1.',
  ],
  [
    'Knight fork',
    '8/3q3k/8/3N4/8/8/8/4K3 w - - 0 1',
    'd5f6',
    'The knight attacks h7 and d7. After the king escapes, the queen is lost.',
  ],
  [
    'Back-rank mate',
    '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    'd1d8',
    'The rook covers the eighth rank. The three pawns block the king’s escape.',
  ],
  [
    'Back-rank mate',
    '2k1r3/1ppp4/8/8/8/8/5PPP/6K1 b - - 0 1',
    'e8e1',
    'The rook covers the first rank. White’s own pawns take away every flight square.',
  ],
  [
    'Back-rank mate',
    '3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    'd1d8',
    'Removing the only defender on d8 gives mate along the eighth rank.',
  ],
]
const count = basics.length + Math.min(144, drills.length)
function patternAt(i: number) {
  if (i < basics.length) return basics[i]
  const q = drills[i - basics.length]
  const board = new Chess(q.fen)
  board.move(q.moves[0])
  const title = q.tags.split(' ')
    .filter(t=>!['short','long','veryLong','middlegame','endgame','opening','advantage','crushing','equality'].includes(t))
    .map(t=>t.replace(/([a-z])([A-Z0-9])/g,'$1 $2').replace(/^./,c=>c.toUpperCase()))
    .join(' · ') || 'Mixed tactics'
  return [title, board.fen(), q.moves[1], 'Follow the line · '+q.moves.slice(1).map(x=>board.move(x).san).join(' ')]
}
export function Patterns({ prefs, nav }: { prefs: Prefs; nav: React.ReactNode }) {

  const [i, go] = useState(()=>read<number>("patternStep",0)%count),
    [hint, toggle] = useState(false),
    [pass, solve] = useState(false),
    [wrong, miss] = useState(false)
  const [title, fen, uci, why] = useMemo(()=>patternAt(i),[i]),
    b = new Chess(fen),
    turn = b.turn(),
    answer = b.move(uci)
  function open(n: number) {
    save("patternStep",n)
    go(n)
    toggle(false)
    solve(false)
    miss(false)
  }
  return (
    <>
      <section className="left">
        <PlayerStrip color={turn === 'w' ? 'b' : 'w'} name="Opponent" review />
        <div className="boardBox">
        <Board
          {...prefs}
          fen={pass ? answer.after : fen}
          bottom={turn}
          last={pass ? uci : undefined}
          mark={pass ? { label: '✓', color: '#529758' } : undefined}
          arrow={!pass && hint ? uci : undefined}
          move={
            pass
              ? undefined
              : (m) => {
                  if (m === uci) solve(true)
                  else {
                    miss(true)
                    void clack('error')
                  }
                }
          }
        />
        </div>
        <PlayerStrip color={turn} name={colorName(turn)} review />
      </section>
      <section className="panel trainPanel">
        {nav}
        <div className="trainingHero">
          <small>Pattern {i + 1} of {count}</small>
          <h2>{title}</h2>
          <p>
            {colorName(turn)} to move.{' '}
            {i < 3
              ? 'Check the king and attack another piece at the same time.'
              : i < 6 ? 'Find checkmate in one move.' : 'Play the first move of the solution.'}
          </p>
        </div>
        <div className="segmented">
          {['Forks', 'Back rank', 'Mixed'].map((s, j) => (
            <button key={s} aria-pressed={Math.min(2,Math.floor(i/3))===j} className={Math.min(2,Math.floor(i / 3)) === j ? 'active' : ''} onClick={() => open(3 * j)}>
              {s}
            </button>
          ))}
        </div>
        <div className="lesson" aria-live="polite">
          <strong>{pass ? answer.san : wrong ? 'Try again' : 'Look for a forcing move'}</strong>
          <p>
            {pass
              ? why
              : i < 3
                ? 'Which square lets the knight attack both targets?'
                : i < 6 ? 'Check the king’s escape squares before you move.' : 'Compare checks, captures and threats.'}
          </p>
        </div>
        <div className="actions">
          <button disabled={pass} onClick={() => toggle(!hint)}>
            {hint ? 'Hide hint' : 'Hint'}
          </button>
          <button onClick={() => open(i)}>Restart</button>
        </div>
        <button className="primary" onClick={() => open((i + 1) % count)}>
          Next position
        </button>
      </section>
    </>
  )
}
