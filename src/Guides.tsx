import { useState } from 'react'
import { Chess } from 'chess.js'
import {
  ArrowRight,
  ArrowLeft,
  Check,
  BookOpen,
  ScanEye,
  Target,
  Swords,
  ChartNoAxesCombined,
  Library,
  Dumbbell,
} from 'lucide-react'
import { Board } from './Board'
import { read, save, type Line, type Ply, colorName } from './game'
import type { Grade } from './controls'
import { assessMove, type Eval } from './engine'
import type { Prefs } from './players'
import { explain } from './explain'

export const guides = [
  {
    name: 'Levy',
    style: 'Move explanations',
    icon: BookOpen,
    desc: 'Understand what a move attacks, protects or gives away.',
  },
  {
    name: 'Hikaru',
    style: 'Tactical calculation',
    icon: Target,
    desc: 'Calculate the strongest reply and compare forcing lines.',
  },
  {
    name: 'Magnus',
    style: 'Positional play',
    icon: ScanEye,
    desc: 'Study activity, structure and the long-term plan.',
  },
]
const goals = [
  { name: 'Play', desc: 'Choose a practice opponent', icon: Swords },
  { name: 'Analysis', desc: 'Review a game move by move', icon: ChartNoAxesCombined },
  { name: 'Openings', desc: 'Build an opening repertoire', icon: Library },
  { name: 'Train', desc: 'Solve a daily challenge', icon: Dumbbell },
] as const
type Destination = (typeof goals)[number]['name']
const note = 'Original commentary inspired by these players. No quotes or affiliation.'
function currentGuide() {
  const i = read('guide', 0)
  return guides[i] ? i : 0
}
export function Welcome({
  prefs,
  example,
  finish,
}: {
  prefs: Prefs
  example: Line
  finish: (t: Destination) => void
}) {
  const [step, set] = useState(0),
    [coach, choose] = useState(currentGuide),
    [goal, select] = useState<Destination>('Play')
  const [ply, advance] = useState(0)
  const move = example.moves[ply - 1]
  return (
    <div className="welcome">
      <div className="helloTop">
        <span className="brand">
          <img src="./knight.svg" alt="" />
          Knightly
        </span>
        <button onClick={() => finish('Play')}>
          Skip setup <ArrowRight size={16} />
        </button>
      </div>
      <div className="introBody">
        <div className="introCopy" key={step}>
          {step === 0 ? (
            <>
              <small>Chess practice & analysis</small>
              <h1>
                Play with
                <br />
                <em>purpose.</em>
              </h1>
              <p>
                Play a practice game, explore openings and see the moves you missed with a personal review
                coach.
              </p>
              <button className="primary" onClick={() => set(1)}>
                Get started <ArrowRight size={19} />
              </button>
              <span className="guestLine">No account required</span>
            </>
          ) : (
            <>
              <small>Setup &nbsp; 0{step} / 02</small>
              <h2>{step === 1 ? 'Choose your focus' : 'Pick a review coach'}</h2>
              <div className="introList">
                {step === 1
                  ? goals.map(({ icon: Icon, name, desc }) => (
                      <button key={name} aria-pressed={goal === name} onClick={() => select(name)}>
                        <Icon />
                        <span>
                          <b>{name}</b>
                          {desc}
                        </span>
                        {goal === name && <Check />}
                      </button>
                    ))
                  : guides.map(({ icon: Icon, name, style, desc }, i) => (
                      <button key={name} aria-pressed={coach === i} onClick={() => choose(i)}>
                        <Icon />
                        <span>
                          <b>
                            {name} · {style}
                          </b>
                          {desc}
                        </span>
                        {coach === i && <Check />}
                      </button>
                    ))}
              </div>
              {step === 2 && <span className="guestLine">{note}</span>}
              <div className="introActions">
                <button onClick={() => set(step - 1)}>
                  <ArrowLeft size={17} /> Back
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    if (step === 1) set(2)
                    else {
                      save('guide', coach)
                      finish(goal)
                    }
                  }}
                >
                  {step === 1 ? 'Next' : 'Open ' + goal}
                  <ArrowRight size={17} />
                </button>
              </div>
            </>
          )}
        </div>
        <div className="introBoard">
          <Board {...prefs} fen={move?.fen ?? example.base} bottom="w" last={move?.uci} />
          <div className="sample">
            <span>
              <b>Opera Game</b> Paris, 1858
            </span>
            <div>
              <button aria-label="Previous example move" disabled={!ply} onClick={() => advance(ply - 1)}>
                <ArrowLeft size={17} />
              </button>
              <span>{move ? move.num + (move.color === 'w' ? '. ' : '... ') + move.san : 'Start'}</span>
              <button
                aria-label="Next example move"
                onClick={() => advance((ply + 1) % (example.moves.length + 1))}
              >
                <ArrowRight size={17} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
function line(fen: string, pv: string[]) {
  const b = new Chess(fen)
  return pv
    .slice(0, 4)
    .map((uci) => b.move(uci).san)
    .join(' ')
}
export function plan(fen: string, uci: string) {
  const b = new Chess(fen),
    m = b.move(uci)
  const n = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }[m.piece]
  const files = 'abcdefgh'
  const center = ['e4', 'd4', 'e5', 'd5'] as const
  const targets = center.filter((s) => b.attackers(s, m.color).includes(m.to))
  if (m.san.includes('#')) return 'Checkmate ends the game immediately.'
  if (m.san.startsWith('O-O')) return 'Castling connects king safety with rook development.'
  if (targets.length) return 'From ' + m.to + ', the ' + n + ' controls ' + targets.join(' and ') + '.'
  if (center.some((s) => s === m.to)) return 'The ' + n + ' takes a central square on ' + m.to + '.'
  if (m.piece === 'r' || m.piece === 'q') {
    const file = m.to[0]
    if (
      !b
        .board()
        .flat()
        .some((p) => p?.type === 'p' && p.square[0] === file)
    )
      return 'The ' + n + ' gains access to the open ' + file + '-file.'
  }
  if (m.piece === 'p') {
    const friends = b
      .findPiece({ type: 'p', color: m.color })
      .filter((s) => Math.abs(files.indexOf(s[0]) - files.indexOf(m.to[0])) === 1)
    if (!friends.length && !m.promotion)
      return 'The pawn on ' + m.to + ' is isolated. Check whether a piece can support it.'
  }
  if (m.captured) return 'After this exchange, compare the activity of the remaining pieces.'
  return 'Study the ' + n + ' on ' + m.to + '. Which piece could you improve next?'
}
export function tacticalLine(before:string,uci:string,reply:string|undefined,best:string,loss:number){
  const b=new Chess(before), m=b.move(uci)
  if (b.isCheckmate()) return m.san+' ends it. No escape square, no block, no capture. That’s mate.'
  if (b.isStalemate()) return 'The king has no moves, but it isn’t in check. That’s stalemate.'
  if (b.isDraw()) return 'That position is a draw. Check the material and the move counter.'
  const piece={q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn',k:'king'}
  const answer=reply?new Chess(m.after).move(reply):undefined
  if(answer?.san.endsWith('#'))return m.san+' lets in mate in one. Find '+answer.san+' before you look at anything else.'
  if(loss>=5&&best!==m.san){
    if(answer?.captured&&answer.to===m.to)return 'Pause on '+m.to+'. Your '+piece[m.piece]+' just landed there and '+answer.san+' takes it. Compare that trade with '+best+'.'
    if(answer?.captured)return 'See the '+piece[answer.captured]+' on '+answer.to+'? After '+m.san+', '+answer.san+' takes it. What changes if you play '+best+' first?'
    if(answer?.san.endsWith('+'))return 'Before you play '+m.san+', look at the checks. '+answer.san+' forces a response. Try '+best+' instead.'
    return 'Play the other side for a second. '+(answer?'After '+m.san+' you have '+answer.san+'. ':'')+'Now compare that with '+best+'.'
  }
  if(m.promotion)return 'A new '+piece[m.promotion]+' on '+m.to+'! Now look for the fastest finish.'
  if(m.isKingsideCastle()||m.isQueensideCastle())return 'Two pieces in one move. The king moves to '+m.to+' and the rook joins the game.'
  if(m.san.endsWith('+'))return 'Check! Can they take the checking piece, block, or move the king?'+(answer?' Start with '+answer.san+'.':'')
  if(m.captured)return m.san+' picks up a '+piece[m.captured]+'. Count the recaptures before you count the material.'
  if(m.piece==='n'||m.piece==='b')return 'Look at the '+piece[m.piece]+' on '+m.to+'. Which new squares does it control?'
  if(m.piece==='p')return 'That pawn can’t go backwards. Look at the squares it controls from '+m.to+' and the ones it left behind.'
  return 'Freeze the board after '+m.san+'. '+(answer?'Can you explain why '+answer.san+' is their reply?':'What changed for the '+piece[m.piece]+'?')
}
export function ReviewGuide({
  initialDebate = false,
  dismiss,
  before,
  move,
  grade,
  prior,
  after,
  reason,
}: {
  initialDebate?: boolean
  dismiss?: () => void
  before: string
  move: Ply
  grade: Grade
  prior: Eval
  after: Eval
  reason: string
}) {
  const [expanded, toggle] = useState(false)
  const [index, select] = useState(currentGuide)
  const Icon = guides[index].icon
  const played = move.san === grade.best
  const reply = after.pv[0] ? line(move.fen, after.pv.slice(0, 1)) : ''
  const mate = reply.endsWith('#')
  const danger = mate
    ? move.san + ' allows ' + reply + ', an immediate checkmate.'
    : grade.loss >= 5 && reply
      ? move.san + ' allows ' + reply + '. ' + explain(move.fen, after.pv[0])
      : ''
  const { missedMate } = assessMove(prior, after, move.color === 'w' ? 1 : -1, move.uci)
  const mateIdea = (() => {
    if (!missedMate || !prior.pv[0]) return ''
    const board = new Chess(before)
    const attack = board.move(prior.pv[0])
    if (board.isCheckmate()) return attack.san + ' ends the game immediately.'
    const replies = board.moves()
    const side = colorName(board.turn())
    const choices = replies.length === 1
      ? side + ' must play ' + replies[0]
      : replies.length === 2
        ? side + ' can only play ' + replies.join(' or ')
        : side + ' has ' + replies.length + ' legal replies'
    return 'After ' + attack.san + ', ' + choices + '.' +
      (prior.pv.length > 2 ? ' Try this line in practice — ' + line(before, prior.pv) + '.' : '')
  })()
  const opinion = (index: number) => mateIdea || (
    index === 0
      ? tacticalLine(before,move.uci,after.pv[0],grade.best,grade.loss)
      : index === 1
        ? (reply
            ? mate
              ? 'Can you spot the mate? ' + reply + ' ends the game.'
              : colorName(new Chess(move.fen).turn()) +
                ' can play ' +
                line(move.fen, after.pv) +
                '. ' +
                explain(move.fen, after.pv[0])
            : 'The game ends here.') + (!played ? ' Compare that with ' + line(before, prior.pv) + '.' : '')
        : (mate ? 'King safety comes first. ' + danger + ' ' : '') +
          (played ? 'Look at ' : 'Consider ') +
          grade.best +
          '. ' +
          plan(before, grade.uci))
  return (
    <div className="mentor">
      <div className="row">
        <Icon size={17} />
        <select
          aria-label="Review coach"
          value={index}
          onChange={(e) => {
            const i = Number(e.target.value)
            save('guide', i)
            select(i)
          }}
        >
          {guides.map((x, i) => (
            <option value={i} key={i}>
              {x.name} · {x.style}
            </option>
          ))}
        </select>
        <span title={note}>Inspired</span>
      </div>
      <p aria-live="polite">{opinion(index)}</p>
      {index===0&&<><button className="coachLineToggle" aria-expanded={expanded} onClick={()=>toggle(!expanded)}>{expanded?'Hide continuation':'Show continuation'}</button>
      {expanded&&<div className="coachLine">
        <b>Played · {move.san} {line(move.fen,after.pv)}</b>
        {!played&&<b>Alternative · {line(before,prior.pv)}</b>}
        <p>{reason}</p><small>{note}</small>
      </div>}</>}
      {grade.loss >= 1.6 && (
        <small>Winning chances fell by {grade.loss.toFixed(1)} percentage points.</small>
      )}
    </div>
  )
}
