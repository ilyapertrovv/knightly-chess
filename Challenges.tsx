import { useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from './Board'
import { Victory } from './Victory'
import { type Prefs } from './players'
import { colorName, other, read, save } from './game'
import { explain } from './explain'
import drills from './drills.json'

export const challenges = ['Grandmaster Challenge', 'Invisible Threats'] as const
type Challenge = (typeof challenges)[number]
const classics = [
  [
    'Morphy · Paris 1858',
    'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#',
    18,
  ],
  [
    'Anderssen · Berlin 1852',
    'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3 Rxe7+ Nxe7 Qxd7+ Kxd7 Bf5+ Ke8 Bd7+ Kf8 Bxe7#',
    32,
  ],
  [
    'Fischer · New York 1956',
    'Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5 Qb3 dxc4 Qxc4 c6 e4 Nbd7 Rd1 Nb6 Qc5 Bg4 Bg5 Na4 Qa3 Nxc3 bxc3 Nxe4 Bxe7 Qb6 Bc4 Nxc3 Bc5 Rfe8+ Kf1 Be6 Bxb6 Bxc4+ Kg1 Ne2+ Kf1 Nxd4+ Kg1 Ne2+ Kf1 Nc3+ Kg1 axb6 Qb4 Ra4 Qxb6 Nxd1',
    21,
  ],
  [
    'Réti · Vienna 1910',
    'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4 Qd8+ Kxd8 Bg5+ Kc7 Bd8#',
    16,
  ],
] as const
import masters from './masters.json'
export const historic = [...masters,...classics.flatMap(([label, text, start]) => {
  const b = new Chess()
  const moves = text.split(' ').map((s) => b.move(s))
  return moves.flatMap((m, i) =>
    i >= start && (i - start) % 2 === 0
      ? [
          {
            label,
            fen: m.before,
            answer: m.lan,
            line: moves
              .slice(i, i + 2)
              .map((x) => x.san)
              .join(' '),
          },
        ]
      : [],
  )
})]
export function Challenges({ mode, prefs, back }: { mode: Challenge; prefs: Prefs; back: () => void }) {
  const gm = mode === challenges[0]
  const total = gm ? historic.length : drills.length
  const [index, set] = useState(() => (read<number>('step-' + mode, 0) % total))
  const [answers, score] = useState<boolean[]>([])
  const [attempt, play] = useState('')
  const q = drills[index % drills.length]
  const setup = new Chess(q.fen)
  setup.move(q.moves[0])
  const puzzle = new Chess(setup.fen())
  const current = gm
    ? historic[index]
    : {
        label: 'Read the danger',
        fen: setup.fen(),
        answer: q.moves[1],
        line: q.moves
          .slice(1)
          .map((m) => puzzle.move(m).san)
          .join(' '),
      }
  const board = new Chess(current.fen)
  const side = board.turn(),
    success = attempt === current.answer
  const answered = !!attempt,
    points = answers.filter(Boolean).length
  const finished = answered && index === total - 1
  function submit(uci: string) {
    if (answered) return
    play(uci)
    const correct = uci === current.answer
    score([...answers, correct])
  }
  function next() {
    const n = (index + 1) % total
    if (n === 0) {
      score([])
    }
    save('step-' + mode, n)
    set(n)
    play('')
  }
  return (
    <section className="workbench">
      <div className="row between">
        <button className="link" onClick={back}>
          ‹ {gm?'Learn':'Puzzles'}
        </button>
        <span>
          {index + 1} / {total}
        </span>
      </div>
      <h1>{mode}</h1>
      <div className="visionGrid">
        <div style={{ position: 'relative' }}>
          <Board
            key={index}
            {...prefs}
            helpers
            fen={answered && attempt!=='skip' ? new Chess(current.fen).move(attempt).after : current.fen}
            bottom={gm ? side : other(side)}
            move={answered ? undefined : submit}
            arrow={answered && attempt==='skip' ? current.answer : undefined}
            last={answered&&attempt!=='skip'?attempt:gm ? undefined : q.moves[0]}
          />
          {finished && points === total && <Victory title="Perfect score" />}
        </div>
        <div className="labStack">
          <div className="row between">
            <b>{current.label}</b>
            <span>{colorName(side)} to move</span>
          </div>
          <progress value={index + Number(answered)} max={total} />
          <p>
            {gm
              ? 'Match the move played in this classic game. Other moves may also be strong.'
                : 'You are seated on the defending side. Move the opponent’s piece to reveal their strongest immediate threat.'}
          </p>
          {answered && (
            <div className="watchReport" role="status">
              <strong>
                {success
                  ? 'Correct'
                  : attempt === 'skip'
                    ? 'Solution'
                    : 'You chose ' + new Chess(current.fen).move(attempt).san}{' '}
                · {current.line}
              </strong>
              <p>{explain(current.fen, current.answer)}</p>
              {!gm && <small>{q.tags.replaceAll(' ', ' · ')}</small>}
            </div>
          )}
          {(answers.length > 0) && (
            <b>
              Correct · {points} / {answers.length}
            </b>
          )}
          <button
            className={answered ? 'primary' : 'smallBtn'}
            onClick={answered ? next : () => submit('skip')}
          >
            {!answered ? 'Reveal solution' : finished ? 'Play again' : 'Next position →'}
          </button>
        </div>
      </div>
    </section>
  )
}
