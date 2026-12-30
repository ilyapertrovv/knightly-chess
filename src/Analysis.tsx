import { MaiaCheck } from './MaiaCheck'
import { ReviewLines } from './ReviewLines'
import './reviewLines.css'
import type { Tools } from './OwnerLoader'
import { EvaluationBar } from './EvaluationBar'
import { DEFAULT_POSITION } from 'chess.js'
import { ReviewLab } from './ReviewLab'
import { summary, isIssue } from './insights'
import { bookLength } from './bookLines'
import { BookOpen } from 'lucide-react'
import { Breakdown, Retry, reportFor } from './Reports'
import { empty, read, save, defaults, names, rating, type Match } from './game'
import { CopyTools, PanelInfo } from './MatchTools'
import { ReviewGuide } from './Guides'
import { Inspector } from './Inspector'
import { explain } from './explain'
import { openingFor } from './openings'
import { Compare, EnginePicker } from './Compare'
import { useEffect, useMemo, useState } from 'react'
import { Chess, type Color } from 'chess.js'
import { ArrowLeftRight, FileUp, Download, RotateCw, ChartNoAxesCombined, CircleHelp } from 'lucide-react'
import { type Line, fenAt, parseGame, colorName, download, plyOf, type Config, type Ply } from './game'
import { Board } from './Board'
import {
  choose,
  contrasts,
  qualityColors,
  assessMove,
  reviewPair,
  qualityNames,
  qualitySymbols,
  chance,
  suggestions,
  type Candidate,
  type Eval,
  scoreFor,
  fast,
  whiteScore,
} from './engine'
import { useArrows, PlayerStrip, type Prefs } from './players'
import { type Grade, Modal, Moves, Steps } from './controls'

export const example = parseGame(`[White "Paul Morphy"]
[Black "Duke & Count"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`)
const cache = new Map<string, Eval>()
function put(fen: string, v: Eval) {
  if (cache.size > 1200) cache.delete(cache.keys().next().value!)
  cache.set(fen, v)
}
export function grade(line: Line, index: number, a: Eval, b: Eval): Grade {
  const m = line.moves[index],
    before = new Chess(fenAt(line, index))
  let best = m.san
  if (a.pv.length) best = before.move(a.pv[0]).san
  const sign = m.color === 'w' ? 1 : -1
  const {loss, level} = assessMove(a,b,sign,m.uci)
  // A sound sacrifice must offer a legal capture of a more valuable piece.
  const worth = { k: 100, q: 9, r: 5, b: 3, n: 3, p: 1 }
  let brilliant = false
  if (best === m.san && sign * b.cp >= -35 && sign * a.cp < 250 && !m.san.endsWith('#')) {
    const played = new Chess(fenAt(line, index)).move(m.uci)
    const after = new Chess(m.fen)
    const cost = worth[played.piece] - (played.captured ? worth[played.captured] : 0)
    brilliant =
      cost >= 3 &&
      after.moves({ verbose: true }).some((c) => {
        if (!c.captured || c.to !== played.to) return false
        return (
          cost > worth[c.piece] ||
          !new Chess(c.after).moves({ verbose: true }).some((r) => r.to === c.to && r.captured)
        )
      })
  }
  const [name, label, color] = m.san.endsWith('#')
    ? ['Checkmate', '#', '#41cb96']
    : brilliant
      ? ['Brilliant', '!!', '#09bdb2']
      : [qualityNames[level], qualitySymbols[level], qualityColors[level]]
  return { name, label, color, loss, best, uci: a.pv[0] ?? m.uci, accuracy: 100 * Math.exp(-loss / 23) }
}
function graphValue(cp: number) {
  return Math.min(99, Math.max(1, 100 - chance(cp) * 100))
}
function EvalGraph({
  grades,
  data,
  idx,
  set,
}: {
  grades: (Grade | undefined)[]
  data: (Eval | undefined)[]
  idx: number
  set: (i: number) => void
}) {
  const n = Math.max(1, data.length - 1)
  const pts = data.flatMap((e, i) => (e ? [(i * 100) / n + ',' + graphValue(e.cp)] : []))
  return (
    <div
      className="graph"
      role="slider"
      aria-label="Game evaluation"
      tabIndex={0}
      aria-valuemin={0}
      aria-valuemax={n}
      aria-valuenow={idx}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        set(Math.min(n, Math.max(0, Math.round((n * (e.clientX - r.left)) / r.width))))
      }}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {pts.length > 0 && (
          <>
            <polygon
              points={'0,100 ' + pts.join(' ') + ' ' + ((pts.length - 1) * 100) / n + ',100'}
              fill="#dcdbe6"
            />
            <polyline
              points={pts.join(' ')}
              fill="none"
              stroke="#9a80ff"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}
        <path d="M0 50H100" stroke="#838191" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      </svg>
      {grades.map((g, i) =>
        g && data[i + 1] ? (
          <span
            key={i}
            className="graphDot"
            title={g.name}
            style={{
              background: g.color,
              left: ((i + 1) * 100) / n + '%',
              top: graphValue(data[i + 1]!.cp) + '%',
            }}
          />
        ) : null,
      )}
      <i style={{ left: Math.min(99.4, (100 * idx) / n) + '%' }} />
    </div>
  )
}
export function Analysis({
  line: original,
  entry,
  tools,
  broadcastPanel,tournament = false,
  study = false, rehearsal=false,
  openImport,
  prefs,
  config,
}: {
  line: Line
  entry?: 'Coach Debate' | 'Opening Novelty Detector'
  tools?: Tools
  broadcastPanel?:React.ReactNode; tournament?: boolean
  study?: boolean; rehearsal?:boolean
  openImport: () => void
  prefs: Prefs
  config: Config
}) {
  const [compare, comparing] = useState(false)
  const [following, track] = useState(false)
  const [lab, launch] = useState(false)
  const [line, replace] = useState(original)
  const [quality, showQuality] = useState(false)
  const [rankedFor, setRankedFor] = useState<object>()
  const [hover, point] = useState<number>()
  const [rows, rank] = useState<Candidate[]>([])
  const [problem, reportProblem] = useState(false)
  const [openDebate, requested] = useState(entry === 'Coach Debate')
  const [idx, setIdx] = useState(
      study || !line.moves.length
        ? 0
        : entry === 'Opening Novelty Detector'
          ? Math.min(bookLength(line) + 1, line.moves.length)
          : 1,
    ),
    [bottom, flip] = useState<Color>('side' in line && line.side === 'b' ? 'b' : 'w')
  const [recap, summarize] = useState(!study&&prefs.flags?.engine!==false&&!!(line as Match).id&&!!line.result&&line.result!=='*'&&!tournament)
  const [depth, level] = useState(13)
  const [linesOpen, showLines] = useState(false)
  const [redo, drill] = useState<number>(),
    [enabled, enable] = useState(study || prefs.flags?.engine !== false)
  useEffect(() => {
    enable(study || prefs.flags?.engine !== false)
  }, [study, prefs.flags?.engine])
  const [inspecting, inspect] = useState(false)
  const [guide, help] = useState(false),
    [side, sideAs] = useState<Color | 'free'>('free'),
    [cfg, change] = useState<Config>(() =>
      study
        ? {
            ...defaults,
            ...config,
            mode: 'maia',
            ...read<Partial<Config>>('studyBot', {}),
            ...(tournament || rehearsal ? { mode: 'maia' as const } : {}),
          }
        : config,
    )
  const [refresh, reload] = useState(0)
  const predicted = ['coach', 'maia', 'style', 'clubBot'].includes(cfg.mode)
  const chooseBot = (next: Config) => {
    change(next)
    const { mode, clubBot, maia, coach, style, rated, styleElo, inconsistency } = next
    save('studyBot', { mode, clubBot, maia, coach, style, rated, styleElo, inconsistency })
  }
  const [reply, setReply] = useState(false)
  const [tries, trial] = useState<Ply[]>([])
  const [extra, showExtra] = useState<Eval>()
  const [error, fail] = useState(''),
    [run, retry] = useState(0)
  const [scores, setScores] = useState<(Eval | undefined)[]>(Array(line.moves.length + 1).fill(undefined))
  const [alt, showAlt] = useState(false)
  const set = (n: number) => {
    if (following) return
    setIdx(Math.max(0, Math.min(n, line.moves.length)))
    trial([])
    showAlt(false)
  }
  const n = line.moves.length
  const at = Math.max(0, idx - 1)
  useArrows(idx, set, n)
  useEffect(() => {
    const controller = new AbortController()
    if (!enabled) return
    async function review() {
      let previous:Eval|undefined
      const b = new Chess(line.base)
      fail('')
      for (let j = 0; j <= (study ? idx : n); j++) {
        const i = study ? idx - j : j
        if (study && scores[i]) continue
        if (study) b.load(fenAt(line, i))
        else if (i) b.move(line.moves[i - 1].uci)
        if (controller.signal.aborted) return
        const fen = b.fen()
        let value = scoreFor(b) ?? (depth === 13 ? cache.get(fen) : undefined)
        if (!value) {
          const report = await fast.search(
            fen,
            { depth, ms: depth === 17 ? 900 : depth === 9 ? 120 : 220 },
            controller.signal,
          )
          if (controller.signal.aborted) return
          value = report.lines[0]
          // Recheck shallow or unstable evaluations before assigning a severe grade.
          if(value.depth<10 && depth>=13 && !value.mate){
            const deeper=await fast.search(fen,{depth:14,ms:600},controller.signal)
            if(deeper.lines[0].depth>value.depth)value=deeper.lines[0]
          }
          if (depth === 13) put(fen, value)
        }
        // A volatile low-depth line should not decide a blunder on its own.
        if(!study && i && previous && value.mate!==0 && depth>=13 && (previous.depth<16 || value.depth<16)){
          const ply=line.moves[i-1],sign=ply.color==='w'?1:-1
          if(assessMove(previous,value,sign,ply.uci).level===5){
            const pair=[fenAt(line,i-1),fen]
            const checked:Eval[]=[]
            for(const [sideIndex,position] of pair.entries()){
              const priorEval=sideIndex===0?previous:value
              if(priorEval.depth>=16){checked.push(priorEval);continue}
              const end=scoreFor(new Chess(position))
              checked.push(end??(await fast.search(position,{depth:17,ms:950,cleanHash:true},controller.signal)).lines[0])
            }
            if(controller.signal.aborted)return
            if(checked[0].depth>=previous.depth&&checked[1].depth>=value.depth){
              setScores(old=>{const copy=[...old];copy[i-1]=checked[0];return copy})
              value=checked[1]
            }
          }
        }
        previous=value
        setScores((values) => {
          const copy = [...values]
          if (!copy[i] || copy[i]!.depth <= value.depth) copy[i] = value
          return copy
        })
      }
    }
    review().catch((e) => {
      if (!controller.signal.aborted) fail(e.message || 'Review interrupted.')
    })
    return () => controller.abort()
  }, [line, run, n, enabled, depth, study ? idx : 0])
  const gradeCache = useMemo(() => new WeakMap<Ply, { a: Eval; b: Eval; grade: Grade }>(), [line.base])
  const grades = useMemo(
    () =>
      line.moves.map((ply, i) => {
        const a = scores[i],
          b = scores[i + 1]
        if (!a || !b) return
        const cached = gradeCache.get(ply)
        if (cached?.a === a && cached.b === b) return cached.grade
        const result = grade(line, i, a, b)
        gradeCache.set(ply, { a, b, grade: result })
        return result
      }),
    [scores, line],
  )
  const theory = bookLength(line)
  const count = grades.filter(Boolean).length
  const match = line as Match
  useEffect(() => {
    if (!study && count === n && match.id && match.result && !match.config?.local) {
      const r = reportFor(line, grades, match.side)
      if (match.side && grades.length) {
        const missed = grades.flatMap((g, i) =>
          g && g.loss >= 10 && g.uci && line.moves[i].color === match.side
            ? [{ fen: fenAt(line, i), answer: g.uci, played: line.moves[i].san, loss: g.loss }]
            : [],
        )
        if (missed.length) {
          const all = [...missed, ...read<typeof missed>('memory', [])]
          save('memory', all.filter((q, i) => all.findIndex((t) => t.fen === q.fen) === i).slice(0, 80))
        }
      }
      if (r) save('report-' + match.id, { ...r, issues: summary(match, grades) })
    }
  }, [count, line, n, grades])
  const mistakes = grades.flatMap((g, i) => (g && isIssue(g) ? [i] : []))
  const nextIssue = mistakes.find(i => i >= idx) ?? mistakes[0]
  const gradeNow = grades[idx - 1],
    move = line.moves[idx - 1]
  const [deepMove, requestDeep] = useState<Ply>()
  const [deepError, showDeepError] = useState<Ply>()
  useEffect(() => {
    if (!deepMove || deepMove !== move || !enabled || following || tournament || alt) {
      if (deepMove) requestDeep(undefined)
      return
    }
    const ac = new AbortController()
    reviewPair(fenAt(line,idx-1),move.fen,ac.signal).then(([a,b]) => {
      if (ac.signal.aborted) return
      setScores(current => {
        const copy = [...current]
        copy[idx-1] = a
        copy[idx] = b
        return copy
      })
      requestDeep(undefined)
    }).catch(() => {
      if (!ac.signal.aborted) {
        requestDeep(undefined)
        showDeepError(move)
      }
    })
    return () => ac.abort()
  }, [deepMove,move,idx,line,enabled,following,tournament,alt,depth])
  const detail = (() => {
    const a = scores[idx-1], b = scores[idx]
    if (!move || !gradeNow || !a || !b || !enabled || following || tournament || alt || tries.length) return null
    const {missedMate} = assessMove(a,b,move.color === 'w' ? 1 : -1,move.uci)
    const done = a.depth >= 22 && (b.depth >= 22 || b.depth === 0)
    return <section className="gradeDetail" aria-label="Grade explanation">
      {missedMate && <strong>{gradeNow.best} forces mate in {Math.abs(a.mate!)}. After {move.san}, Stockfish still favors {colorName(move.color)} but found no forced mate at this depth.</strong>}
      <span>{gradeNow.best === move.san ? 'Engine choice' : 'Best '+gradeNow.best} · {gradeNow.loss < 0.05 && gradeNow.best !== move.san ? '<0.1' : gradeNow.loss.toFixed(1)} pp lost · Depth {a.depth}/{b.depth || 'end'}</span>
      {!done && b.depth > 0 && <button type="button" className="link" onClick={()=>{showDeepError(undefined);requestDeep(deepMove ? undefined : move)}}>{deepMove ? 'Stop deeper check' : 'Recheck move · Depth 22'}</button>}
      {deepError === move && <span>Search interrupted. Try again.</span>}
    </section>
  })()
  const reason = useMemo(
    () => (gradeNow ? explain(fenAt(line, at), gradeNow.uci) : ''),
    [line, at, gradeNow?.uci],
  )
  const pos = alt ? idx - 1 : idx
  const bestReply = useMemo(() => {
    const uci = scores[idx]?.pv[0]
    return reply && idx && uci ? plyOf(new Chess(fenAt(line, idx)).move(uci)) : undefined
  }, [reply, idx, line, scores[idx]])
  const actual = line.moves[idx]
  const misses = grades.flatMap((g, i) =>
    g && g.loss >= 5 && (grades[i + 1]?.loss ?? 0) >= 5 ? [i + 1] : [],
  )
  const jump = misses.find((i) => i > idx) ?? misses[0]
  const ev = tries.length ? extra : scores[pos]
  const last = tries.at(-1) ?? line.moves[pos - 1]
  const fen = last?.fen ?? line.base
  const finished =
    study && (new Chess(fen).isGameOver() || (idx === n && !!line.result && line.result !== '*'))
  const waiting = !finished && study && side !== 'free' && idx === n && !alt && new Chess(fen).turn() !== side
  const suggestion = ev?.pv[0]
  const nextSan = suggestion && !reply && !study ? new Chess(fen).move(suggestion).san : ''
  function branch(uci: string) {
    showExtra(undefined)
    trial([...tries, plyOf(new Chess(fen).move(uci))])
  }
  function play(step: number, uci: string) {
    const first = tries[0] ?? bestReply ?? line.moves[at]
    const b = new Chess(step ? first.fen : fenAt(line, pos))
    const item = plyOf(b.move(uci))
    showExtra(undefined)
    trial(step ? [first, item] : [item])
  }
  const [verdict,judge]=useState<{move:Ply;before:Eval;after:Eval;grade:Grade;depth:number}>()
  const [trialError,problemWithTrial]=useState('')
  const currentTrial=verdict?.move===last && verdict?.depth===depth && tries.length ? verdict : undefined
  const priorFen=tries.at(-2)?.fen??fenAt(line,pos)
  useEffect(() => {
    const move=tries.at(-1)
    problemWithTrial('')
    judge(undefined)
    showExtra(undefined)
    if(!move||!enabled)return
    const ac=new AbortController()
    const evaluate=async (position:string)=>{
      const known=scoreFor(new Chess(position))??(depth===13?cache.get(position):undefined)
      if(known)return known
      const {lines}=await fast.search(position,{depth,ms:depth===17?900:depth===9?120:220},ac.signal)
      if(!lines[0])throw Error('No evaluation available')
      if(!ac.signal.aborted&&depth===13)put(position,lines[0])
      return lines[0]
    }
    async function analyzeTrial(item:Ply){
      const before=await evaluate(priorFen)
      if(ac.signal.aborted)return
      const after=await evaluate(item.fen)
      if(ac.signal.aborted)return
      const result=grade({base:priorFen,players:line.players,moves:[item]},0,before,after)
      judge({move:item,before,after,grade:result,depth})
      showExtra(after)
    }
    analyzeTrial(move).catch(()=>{if(!ac.signal.aborted)problemWithTrial('Unable to grade this move.')})
    return ()=>ac.abort()
  },[tries,priorFen,enabled,depth,refresh])
  const trialFeedback=tries.length>0&&<div className="trialFeedback" aria-live="polite">
    {currentTrial?<><div className="row between">
      <strong style={{color:currentTrial.grade.color}}>{last.san} {currentTrial.grade.label} · {currentTrial.grade.name}</strong>
      <b title="White evaluation before and after">{whiteScore(currentTrial.before)} → {whiteScore(currentTrial.after)}</b>
    </div>
    {currentTrial.grade.uci!==last.uci&&<button className="link" onClick={()=>{
      const better=plyOf(new Chess(priorFen).move(currentTrial.grade.uci))
      showExtra(undefined)
      trial([...tries.slice(0,-1),better])
    }}>Try {currentTrial.grade.best} instead</button>}
    </>:trialError?<button onClick={()=>reload(refresh+1)}>{trialError} Retry</button>:<span>Grading {last.san}…</span>}
  </div>
  // Predictions must match the board, history, model settings and selected ranking.
  const predictionKey=useMemo(()=>({}),[line,idx,cfg,quality,refresh])
  useEffect(() => {
    if (!study || alt || !enabled || finished || (waiting && predicted) || !scores[idx]) return
    const ac = new AbortController()
    point(undefined)
    reportProblem(false)
    rank([])
    const timer = setTimeout(() => {
      ;(quality && !waiting
        ? contrasts(fen, ac.signal)
        : suggestions(
            cfg,
            fen,
            [line.base, ...line.moves.slice(Math.max(0, idx - 8), idx).map((m) => m.fen)].slice(-8, -1),
            ac.signal,
          )
      )
        .then(async (data) => {
          if (ac.signal.aborted || !data.length) return
          if (cfg.mode === 'rated' && !quality) data = data.slice(0, 1)
          if (waiting) {
            await new Promise((ok) => setTimeout(ok, 380))
            if (!ac.signal.aborted) studyMove(data[0].uci)
            return
          }
          // Compare each candidate using exactly the same cached evaluations as the played move.
          const before = scores[idx]!
          if (quality && before.pv[0] && !data.some((x) => x.uci === before.pv[0])) {
            const m = new Chess(fen).move(before.pv[0])
            data = [{ uci: m.lan, san: m.san, detail: '' }, ...data.slice(0, 4)]
          }
          setRankedFor(predictionKey)
          rank(data)
          const verified: Candidate[] = []
          for (const row of data) {
            if (ac.signal.aborted) return
            const board = new Chess(fen)
            board.move(row.uci)
            const key = board.fen()
            const after =
              scoreFor(board) ??
              cache.get(key) ??
              (await fast.search(key, { depth: 13, ms: 220 }, ac.signal)).lines[0]
            if (ac.signal.aborted) return
            put(key, after)
            const {level} = assessMove(before, after, board.turn() === 'b' ? 1 : -1, row.uci)
            verified.push({
              ...row,
              detail: quality ? whiteScore(after) : row.detail,
              quality: level,
            })
          }
          if (quality) verified.sort((a, b) => a.quality! - b.quality!)
          setRankedFor(predictionKey)
          rank(verified)
        })
        .catch(() => {
          if (!ac.signal.aborted) reportProblem(true)
        })
    }, 80)
    return () => {
      clearTimeout(timer)
      ac.abort()
    }
  }, [study, alt, cfg, fen, idx, line, quality, enabled, refresh, waiting, scores[idx]])
  // A human-model reply is sampled independently of the review engine.
  useEffect(() => {
    if (!waiting || !predicted || new Chess(fen).isGameOver()) return
    const ac = new AbortController()
    reportProblem(false)
    const timer = setTimeout(() => {
      choose(cfg, line, ac.signal, 1000, true)
        .then((uci) => {
          if (!ac.signal.aborted) studyMove(uci)
        })
        .catch(() => {
          if (!ac.signal.aborted) reportProblem(true)
        })
    }, 400)
    return () => {
      clearTimeout(timer)
      ac.abort()
    }
  }, [waiting, predicted, cfg, fen, line, refresh])
  function studyMove(uci: string) {
    const ply = plyOf(new Chess(fen).move(uci))
    const next = [...line.moves.slice(0, idx), ply]
    replace({ ...line, players: { w: 'White', b: 'Black' }, moves: next, result: '*' })
    setScores((values) => [...values.slice(0, idx + 1), undefined])
    // The previous line length cannot bound the newly appended ply.
    setIdx(next.length)
    trial([])
    showAlt(false)
  }
  const sample=['e4','e5','Nf3','Nc6','Bb5','a6','Ba4','Nf6','O-O','Be7']
  const sampleActive=rehearsal&&line.base===DEFAULT_POSITION&&!original.moves.length&&idx<sample.length&&line.moves.slice(0,idx).every((m,i)=>sample[i]===m.san)
  const activeRows = enabled && study && !finished && !alt && !waiting && rankedFor === predictionKey ? rows : []
  // Human predictions stay in model order even when the engine prefers a different reply.
  const pick = activeRows.every((r) => r.quality !== undefined)
    ? predicted && !quality ? activeRows[0] : activeRows.reduce<Candidate | undefined>(
        (best, row) => (!best || row.quality! < best.quality! ? row : best),
        undefined,
      )
    : undefined
  const missed = (grades[idx - 2]?.loss ?? 0) >= 5 && (gradeNow?.loss ?? 0) >= 5
  const maiaReplies = cfg.mode === 'maia' && !quality
  const avg = (color: Color) => {
    const group = grades.filter((v, i) => v && line.moves[i].color === color)
    return group.length ? (group.reduce((s, v) => s + v!.accuracy, 0) / group.length).toFixed(1) + '%' : '—'
  }
  const player = (color: Color) => (
    <PlayerStrip
      base={line.base}
      played={[...line.moves.slice(0, pos), ...tries]}
      avatar={match.side === color ? prefs.avatar : undefined}
      opening={openingFor([...line.moves.slice(0, pos), ...tries], color)}
      name={line.players[color]}
      color={color}
      extra={line.players[color] === colorName(color) ? undefined : colorName(color)}
      review
    >
      <span className="accuracy" title="Estimated accuracy">
        {avg(color)} <small>accuracy</small>
      </span>
    </PlayerStrip>
  )
  return (
    <>
      <section className="left">
        {player(bottom === 'w' ? 'b' : 'w')}
        <div className="boardBox">
          <EvaluationBar value={ev} bottom={bottom} enabled={!!enabled} />
          <Board
            bottom={bottom}
            {...prefs}
            fen={fen}
            last={last?.uci}
            colors={activeRows.map((r, i) =>
              r.quality === undefined ? '#aab1b9' : qualityColors[r.quality],
            )}
            arrows={activeRows.map((r) => r.uci)}
            move={
              study && !following && !alt && !waiting
                ? studyMove
                : !study && enabled && !reply
                  ? branch
                  : !!bestReply && tries.length < 2
                    ? (uci) => play(tries.length, uci)
                    : undefined
            }
            arrow={
              reply && !tries.length
                ? bestReply?.uci
                : alt
                  ? gradeNow?.uci
                  : tries.length && !reply
                    ? suggestion
                    : undefined
            }
            bookMove={pos > 0 && pos <= theory && !alt && !tries.length}
            mark={!enabled ? undefined : tries.length ? currentTrial?.grade : alt ? undefined : grades[pos - 1]}
          />
        </div>
        {player(bottom)}
      </section>
      <section
        className={
          'panel reviewPanel' + (study ? ' studyPanel' : '') + (reply ? ' compareMode replyMode' : '')
        }
      >
        <div className="row between">
          <h2>{rehearsal?'Practice board':tournament ? 'Tournament Analysis' : study ? 'Study board' : 'Game review'}</h2>
          <div className="row icons">
            <button className="smallBtn coachButton" onClick={() => inspect(true)}>
              Coach
            </button>
            <button
              title="Flip board"
              aria-label="Flip board"
              onClick={() => flip(bottom === 'w' ? 'b' : 'w')}
              className="icon"
            >
              <ArrowLeftRight size={17} />
            </button>
            <button
              title="Export PGN"
              aria-label="Export PGN"
              onClick={() => download(line)}
              className="icon"
            >
              <Download size={18} />
            </button>
            <button className="smallBtn" onClick={openImport}>
              <FileUp size={16} />
              Import PGN
            </button>
          </div>
        </div>
        {rehearsal&&<section className="practiceStrip">
          <div><small>Stockfish 19 Lite · {scores[idx]? 'Depth '+scores[idx]!.depth:'Analyzing…'}</small>
          <button className="link" onClick={()=>{sideAs('free');replace(empty());set(0);setScores([undefined]);flip('w')}}>Reset board</button></div>
          <div className="move-list" aria-label="Broadcast moves">{line.moves.slice(0,pos).map((m,i)=><span className={'node '+(m.color==='w'?'white':'black')} key={i}>{m.san} </span>)}</div>
          {side==='free'&&!alt&&<div>
            <small>{sampleActive?'Follow the sample game or move any piece.':idx<n?'Follow the imported moves.':finished?'Game over':'Choose a suggestion or play a move.'}</small>
            {(idx<n||sampleActive)&&<button className="primary" onClick={()=>{if(idx<n)set(idx+1);else if(sampleActive)studyMove(new Chess(fen).move(sample[idx]).lan)}}>Next move · {idx}/{idx<n?n:sample.length}</button>}
          </div>}
        </section>}
        {study && tools && (
          <>
            <button className="labLaunch" aria-expanded={compare} onClick={() => comparing(!compare)}>
              Private comparison <span>Maia · Stockfish Elo · Max {compare ? '−' : '+'}</span>
            </button>
            {compare && !alt && !finished && (
              <tools.PrivateComparison
                key={fen}
                line={line}
                idx={idx}
                play={following || waiting ? undefined : studyMove}
              />
            )}
            {tournament&&<details className="follow"><summary>Share this game · Get a link and code</summary>{broadcastPanel}</details>}<tools.Follow
              expanded={tournament}
              tracking={(state) => {
                track(state)
                if (state) {
                  setIdx(n)
                  trial([])
                  showAlt(false)
                  sideAs('free')
                  enable(true)
                  chooseBot({ ...cfg, mode: 'maia' })
                  showQuality(false)
                }
              }}
              load={(next) => {
                sideAs('free')
                enable(true)
                if (cfg.mode !== 'maia') chooseBot({ ...cfg, mode: 'maia' })
                showQuality(false)
                setScores((values) =>
                  Array.from({ length: next.moves.length + 1 }, (_, i) =>
                    i <= n && fenAt(line, i) === fenAt(next, i) ? values[i] : undefined,
                  ),
                )
                replace(next)
                setIdx(next.moves.length)
                trial([])
                showAlt(false)
                rank([])
              }}
            />
          </>
        )}
        {study && enabled && !alt && move && (
          <section className="coachReadout" aria-live="polite" aria-label="Coach verdict">
            <div>
              <small>{colorName(move.color)} played</small>
              <b>{move.san}</b>
              <strong style={{ color: gradeNow?.color }}>{gradeNow ? gradeNow.name : 'Evaluating…'}</strong>
            </div>
            {detail}
            {missed && (
              <small className="missTag">
                Miss · {colorName(move.color)} missed a chance after the previous mistake.
              </small>
            )}
            {finished ? (
              <div>Game over</div>
            ) : waiting ? (
              <div>Waiting for {names[cfg.mode]}…</div>
            ) : (
              <div>
                <small>{colorName(new Chess(fen).turn())} reply</small>
                {pick ? (
                  <>
                    <b>{pick.san}</b>
                    <strong style={{ color: qualityColors[pick.quality!] }}>
                      {qualityNames[pick.quality!]}
                    </strong>
                  </>
                ) : (
                  <span>{problem || error ? 'Analysis unavailable' : 'Checking replies…'}</span>
                )}
              </div>
            )}
            {!finished && !waiting && pick && (
              <small>
                {maiaReplies ? 'Maia ' + cfg.maia + ' · ' + pick.detail + ' likelihood · ' : ''}
                {predicted&&!quality
                  ? 'Most likely reply, graded by Stockfish.'
                  : pick.quality! >= 3
                    ? 'All listed replies lose ground. Check Move quality.'
                    : 'Highest graded of the listed moves.'}
              </small>
            )}
          </section>
        )}
        {tournament&&tools&&line.moves.length>0&&<details className="auditMoves" open>
        <summary>Move report · {grades.filter(Boolean).length}/{n} graded</summary>
        <div>{line.moves.map((m,i)=>{
        const g=grades[i],miss=(grades[i-1]?.loss??0)>=5&&(g?.loss??0)>=5
        return <div key={i}><b>{m.num}{m.color==='w'?'.':'…'} {m.san}</b><strong style={{color:g?.color}}>{g?.name??'Checking…'}{miss?' · Miss':''}</strong>
        <small>{g&&g.loss>=5?'Better '+g.best:''}</small></div>
        }).reverse()}</div>
        <small>Newest first · Stockfish estimates. A miss means a missed chance after an opponent’s slip.</small></details>}
        <button className="labLaunch" onClick={() => launch(true)}>
          Key moments <span>Advanced analysis · What if? ›</span>
        </button>
        {lab && (
          <ReviewLab
            {...{ line, grades, scores, idx, prefs }}
            go={(i) => {
              setReply(false)
              set(i)
            }}
            close={() => launch(false)}
          />
        )}
        {entry === 'Opening Novelty Detector' && line.base !== DEFAULT_POSITION && (
          <small>Opening detection needs a game from the standard starting position.</small>
        )}
        {line.base === DEFAULT_POSITION && (
          <button
            title="First move outside the bundled opening sequences. Transpositions may still reach known positions."
            className="novelty"
            disabled={theory >= n}
            onClick={() => {
              setReply(false)
              set(theory + 1)
            }}
          >
            <BookOpen size={15} /> Opening novelty ·{' '}
            {theory < n
              ? line.moves[theory].num +
                (line.moves[theory].color === 'w' ? '. ' : '… ') +
                line.moves[theory].san +
                ' left the book →'
              : 'In book'}
          </button>
        )}
        <div className="row between reviewProgress">
          <span>
            {study
              ? 'Local study'
              : line === example
                ? 'Opera Game · Example'
                : line.result?.replace('1/2-1/2', '½–½')}{' '}
            · {!enabled ? 'Analysis off' : count === n ? 'Review complete' : 'Analyzing ' + count + '/' + n}
          </span>
          {!study && (
            <button className="recapLink" onClick={() => summarize(true)}>
              <ChartNoAxesCombined size={14} /> Scorecard
            </button>
          )}
          <button onClick={() => help(true)}>
            <span className="engineNote">{study ? 'Stockfish 19 Lite' : 'Review help'}</span>{' '}
            <CircleHelp size={15} />
          </button>
        </div>
        {error && (
          <button className="warn" onClick={() => retry(run + 1)}>
            {error} <RotateCw size={14} /> Retry
          </button>
        )}
        {!study && (
          <div className="analysisSwitch">
            <label>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => {
                  setReply(false)
                  set(idx)
                  enable(e.target.checked)
                }}
              />{' '}
              Analysis
            </label>
            <select
              aria-label="Review depth"
              value={depth}
              onChange={(e) => {
                setScores(Array(n + 1).fill(undefined))
                level(+e.target.value)
              }}
            >
              {[9, 13, 17].map((d) => (
                <option key={d} value={d}>
                  Stockfish 19 Lite · {d}
                </option>
              ))}
            </select>
            <button
              disabled={!mistakes.length}
              title={mistakes.length ? 'Retry an inaccuracy, mistake or blunder' : 'No inaccuracies, mistakes or blunders found yet'}
              className="redoBtn"
              onClick={() => drill(mistakes.find((i) => i >= idx - 1) ?? mistakes[0])}
            >
              ↻ Retry mistake
            </button>
          </div>
        )}
        {!enabled ? (
          <PanelInfo line={line} idx={idx} set={set} />
        ) : (
          <>
            <EvalGraph grades={grades} data={scores} idx={pos} set={set} />
            {study ? (
              <>
                <div className="segmented studySide">
                  {(['free', 'w', 'b'] as const).map((c) => (
                    <button
                      key={c}
                      disabled={following}
                      className={side === c ? 'active' : ''}
                      onClick={() => {
                        sideAs(c)
                        if (c !== 'free') {
                          replace({ ...empty(), base: line.base })
                          setScores([undefined])
                          set(0)
                          flip(c)
                        }
                      }}
                    >
                      {c === 'free' ? 'Free study' : c === 'w' ? '♙ Play White' : '♟ Play Black'}
                    </button>
                  ))}
                </div>
                <div className="segmented">
                  <button className={!quality ? 'active' : ''} onClick={() => showQuality(false)}>
                    Bot suggestions
                  </button>
                  <button className={quality ? 'active' : ''} onClick={() => showQuality(true)}>
                    Move quality
                  </button>
                </div>
                {!quality && (
                  <div className="studyBot">
                    <EnginePicker cfg={cfg} change={chooseBot} study />
                    <div className="botLegend">
                      <strong>
                        {names[cfg.mode]} · {rating(cfg)}
                      </strong>
                      <span>
                        {cfg.mode === 'clubBot'
                          ? 'Estimated move shares · Maia + club settings'
                          : cfg.mode === 'style'
                            ? 'Style-adjusted move probabilities'
                            : predicted
                              ? cfg.mode === 'maia'
                                ? 'Maia predicts human choices. Stockfish only grades them.'
                                : 'Predicted human move probabilities'
                              : cfg.mode === 'rated'
                                ? 'One Elo-limited move. Select Move quality for unrestricted analysis.'
                                : cfg.mode === 'max'
                                  ? 'Strongest lines · White evaluation'
                                  : 'Style-ranked lines · White evaluation'}
                      </span>
                    </div>
                  </div>
                )}
                <div className="row between">
                  <h3>{finished ? 'Game over' : colorName(new Chess(fen).turn()) + ' to move'}</h3>
                  <button
                    className="link"
                    disabled={following}
                    onClick={() => {
                      sideAs('free')
                      replace({ ...original })
                      set(0)
                      setScores(Array(original.moves.length + 1).fill(undefined))
                    }}
                  >
                    Restore game
                  </button>
                </div>
                <div className="gradeKey studyLegend">
                  {qualityNames.map((name, i) => (
                    <span key={name} style={{ color: qualityColors[i] }}>
                      {qualitySymbols[i]} {name}
                    </span>
                  ))}
                </div>
                <div className="studyList" aria-busy={!finished&&!problem&&!alt&&!activeRows.length} data-model={quality?'quality':cfg.mode} data-elo={!quality&&cfg.mode==='maia'?cfg.maia:undefined}>
                  {alt ? (
                    <button className="link" onClick={() => showAlt(false)}>
                      Return to played move
                    </button>
                  ) : problem ? (
                    <button onClick={() => reload(refresh + 1)}>Retry engine</button>
                  ) : activeRows.length ? (
                    activeRows.map((r, i) => (
                      <button
                        key={r.uci}
                        aria-disabled={following}
                        data-coach-pick={pick === r || undefined}
                        onMouseEnter={() => point(i)}
                        onMouseLeave={() => point(undefined)}
                        onFocus={() => point(i)}
                        onBlur={() => point(undefined)}
                        onClick={() => {
                          if (!following) studyMove(r.uci)
                        }}
                      >
                        <b
                          style={{
                            background: r.quality === undefined ? '#aab1b9' : qualityColors[r.quality],
                          }}
                        >
                          {i + 1}
                        </b>
                        <strong>{r.san}</strong>
                        {!quality && i === 0 && (
                          <small className="topPick">{predicted ? 'Most likely' : 'Bot pick'}</small>
                        )}
                        {r.quality !== undefined && (
                          <small className="qualityBadge" style={{ color: qualityColors[r.quality] }}>
                            {qualitySymbols[r.quality]} {qualityNames[r.quality]}
                          </small>
                        )}
                        <span>{r.detail}</span>
                      </button>
                    ))
                  ) : (
                    <p>{finished ? 'Game over' : waiting ? 'Opponent is thinking…' : 'Checking moves…'}</p>
                  )}
                </div>
                <div className="studyFeedback" aria-live="polite">
                  {hover !== undefined && activeRows[hover] ? (
                    <div className="explanation">{explain(fen, activeRows[hover].uci)}</div>
                  ) : gradeNow ? (
                    <div className="gradeInfo">
                      <div className="row between">
                        <strong style={{ color: gradeNow.color }}>
                          {move.san} {gradeNow.label} · {gradeNow.name}
                        </strong>
                        <button
                          disabled={following}
                          onClick={() => {
                            trial([])
                            showAlt(!alt)
                          }}
                        >
                          {alt ? 'Show played move' : 'Best move for '+colorName(move.color)+' · ' + gradeNow.best}
                        </button>
                      </div>
                      <p>{reason}</p>
                    </div>
                  ) : (
                    <p>{idx ? 'Grading move…' : 'Play both colors. Select a ranked move or move a piece.'}</p>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="segmented">
                  <button
                    className={!reply ? 'active' : ''}
                    onClick={() => {
                      setReply(false)

                      set(idx)
                    }}
                  >
                    <ChartNoAxesCombined size={17} />
                    Move review
                  </button>
                  <button
                    disabled={!n}
                    className={reply ? 'active' : ''}
                    onClick={() => {
                      setReply(true)
                      set(Math.max(1, idx))
                    }}
                  >
                    Best reply
                  </button>
                </div>
                {reply ? (
                  <>
                    <div className="replyNote">
                      <div className="row between">
                        <strong style={{ color: gradeNow?.color }}>
                          {move ? move.san + ' · ' + (gradeNow?.name ?? 'Analyzing…') : 'Select a move'}
                        </strong>
                        {jump !== undefined && jump !== idx && (
                          <button className="link" onClick={() => set(jump)}>
                            Next missed chance →
                          </button>
                        )}
                      </div>
                      {gradeNow && (
                        <>
                          <div className="swing">
                            Before {whiteScore(scores[idx - 1]!)} → After {whiteScore(scores[idx]!)}
                            {actual &&
                              scores[idx + 1] &&
                              ' → ' + actual.san + ' ' + whiteScore(scores[idx + 1]!)}
                          </div>
                          {bestReply ? (
                            <>
                              <div>
                                Stockfish’s best reply{' '}
                                <button className="link" onClick={() => play(0, bestReply.uci)}>
                                  {bestReply.san}
                                </button>
                                {actual &&
                                  (actual.uci === bestReply.uci
                                    ? ' · Played in game'
                                    : ' · ' +
                                      actual.san +
                                      ((grades[idx]?.loss ?? 0) >= 5 ? ' missed a chance' : ' was played'))}
                              </div>
                              {gradeNow.loss >= 5 && (
                                <div>
                                  Better than {move.san} · <b>{gradeNow.best}</b>
                                </div>
                              )}
                            </>
                          ) : (
                            <div>The game ended here. Select an earlier move.</div>
                          )}
                        </>
                      )}
                    </div>
                    {trialFeedback}
                    {bestReply && (
                      <Compare
                        line={line}
                        at={idx}
                        reference={bestReply}
                        cfg={cfg}
                        change={change}
                        tries={tries}
                        play={play}
                        reset={() => trial([])}
                      />
                    )}
                  </>
                ) : tries.length ? (
                  <div className="gradeInfo">
                    {trialFeedback}
                    <strong>Variation · {tries.map((m) => m.san).join(' ')}</strong>
                    <div className="row between">
                      <span>{colorName(new Chess(fen).turn())} to move</span>
                      {nextSan ? (
                        <button className="smallBtn" onClick={() => branch(suggestion!)}>
                          Best reply · {nextSan}
                        </button>
                      ) : (
                        <span>{new Chess(fen).isGameOver() ? 'Game over' : 'Analyzing…'}</span>
                      )}
                    </div>
                    {suggestion && <p>{explain(fen, suggestion)}</p>}
                    <div className="row between">
                      <button
                        onClick={() => {
                          showExtra(undefined)
                          trial(tries.slice(0, -1))
                        }}
                      >
                        Undo
                      </button>
                      <button onClick={() => set(idx)}>Return to game</button>
                    </div>
                  </div>
                ) : (
                  <div key={idx} className="gradeInfo">
                    {gradeNow ? (
                      <>
                        <div className="row between">
                          <strong style={{ color: gradeNow.color }}>
                            {move.san} · {gradeNow.name}
                            {idx <= theory && (
                              <span className="bookIcon">
                                <BookOpen size={14} /> Book move
                              </span>
                            )}
                          </strong>
                          <b>
                            {whiteScore(scores[idx - 1]!)} → {whiteScore(scores[idx]!)}
                          </b>
                        </div>
                        {detail}
                        {!alt && !following && <div className="lineActions">
                          {gradeNow.uci !== move.uci && scores[idx-1]?.pv.length ? <>
                            <button onClick={() => showLines(true)}>Compare lines</button>
                            <button onClick={() => drill(at)}>Retry move</button>
                          </> : null}
                          {nextIssue !== undefined && nextIssue !== at &&
                            <button onClick={() => set(nextIssue+1)}>Next issue →</button>}
                        </div>}
                        <ReviewGuide
                          initialDebate={openDebate}
                          dismiss={() => requested(false)}
                          before={fenAt(line, idx - 1)}
                          move={move}
                          grade={gradeNow}
                          prior={scores[idx - 1]!}
                          after={scores[idx]!}
                          reason={reason}
                        />
                        {!alt && !reply && suggestion && (
                          <button className="nextBest" onClick={() => branch(suggestion)}>
                            Best move for {colorName(new Chess(fen).turn())} · {nextSan} →
                          </button>
                        )}
                        {gradeNow.loss >= 5 && !alt && !reply && scores[idx]?.pv.length ? (
                          <button
                            onClick={() => {
                              setReply(true)
                              set(idx)
                            }}
                          >
                            Explore the reply →
                          </button>
                        ) : null}
                        <button
                          disabled={following}
                          onClick={() => {
                            trial([])
                            showAlt(!alt)
                          }}
                        >
                          {alt ? 'Show played move' : 'Best move for '+colorName(move.color)+' · ' + gradeNow.best}
                        </button>
                      </>
                    ) : idx === 0 ? (
                      <strong>
                        Starting position {ev && ' · ' + whiteScore(ev)}{' '}
                        {suggestion && (
                          <button onClick={() => branch(suggestion)}>Best move · {nextSan}</button>
                        )}
                      </strong>
                    ) : (
                      <span>Analyzing move {idx}…</span>
                    )}
                  </div>
                )}
              </>
            )}
            {!study && reply && gradeNow && (
              <div className="reviewFix">
                <span style={{ color: gradeNow.color }}>
                  {move.san} {gradeNow.label} · {gradeNow.name}
                </span>
                <button
                  onClick={() => {
                    setReply(false)
                    trial([])
                    showAlt(true)
                  }}
                >
                  Show best move · {gradeNow.best}
                </button>
              </div>
            )}
            <Moves line={line} idx={idx} set={set} grades={grades} />
            {!study && <CopyTools line={line} idx={idx} />}
          </>
        )}
        <Steps key={linesOpen || redo !== undefined ? 'paused' : 'game'} idx={idx} max={n} set={set} />
      </section>
      {linesOpen && gradeNow && scores[at]?.pv.length && scores[idx] && (
        <ReviewLines fen={fenAt(line,at)} move={move} prior={scores[at]!} after={scores[idx]!}
          prefs={prefs} bottom={bottom} close={()=>showLines(false)}
          retry={()=>{showLines(false);drill(at)}} />
      )}
      {redo !== undefined && grades[redo] && (
        <Retry line={line} i={redo} g={grades[redo]!} prefs={prefs} close={() => drill(undefined)} />
      )}
      {recap && (
        <Modal title="Game scorecard" close={() => summarize(false)}>
          <p>
            {count} of {n} moves analyzed · Estimated accuracy
          </p>
          <EvalGraph
            grades={grades}
            data={scores}
            idx={idx}
            set={(i) => {
              set(i)

              setReply(false)
              summarize(false)
            }}
          />
          <div className="scoreSides">
            {(['w', 'b'] as Color[]).map((c) => (
              <div key={c}>
                <span>
                  {match.side === c && prefs.avatar ? (
                    <img loading="lazy" decoding="async" width="40" height="40" src={prefs.avatar} className="scoreAvatar" alt="" />
                  ) : (
                    <span className="scoreAvatar">{c === 'w' ? '♔' : '♚'}</span>
                  )}
                  {colorName(c)}{line.players[c]!==colorName(c)?' · '+line.players[c]:''}
                </span>
                <b>{avg(c)}</b>
              </div>
            ))}
          </div>
          {count===n && n>0 && <section className="report12"><b>Game performance</b>
          {(['w','b'] as const).map(c=>{
           const own=grades.filter((g,i)=>g&&line.moves[i].color===c)
           if(!own.length)return null
           const accuracy=own.reduce((sum,g)=>sum+g!.accuracy,0)/own.length
           return <div key={c}>{colorName(c)} · {Math.round(accuracy)}/100 · {own.filter(g=>g!.loss<5).length} solid · {own.filter(g=>g!.loss>=5).length} to revisit</div>
          })}<small>Engine accuracy, not an Elo rating. Book, great and missed opportunities can overlap with move grades.</small></section>}
          <div className="counts">
            <div>
              <b>{line.moves.slice(0, theory).filter(m => m.color === 'w').length}</b>
              <span className="bookIcon">
                <BookOpen size={15} /> Book moves
              </span>
              <b>{line.moves.slice(0, theory).filter(m => m.color === 'b').length}</b>
            </div>
            {['Great', 'Miss', 'Brilliant', ...qualityNames, 'Checkmate'].map((name) => {
              const great = name === 'Great',
                miss = name === 'Miss'
              if (great || miss) {
                const totals = (['w', 'b'] as Color[]).map(
                  (c) =>
                    grades.filter(
                      (g, i) =>
                        g &&
                        line.moves[i].color === c &&
                        (grades[i - 1]?.loss ?? 0) >= 5 &&
                        (great ? g.loss < 1 : g.loss >= 5),
                    ).length,
                )
                return (
                  <div
                    key={name}
                    title={great ? 'Strong conversion after a slip' : 'Opportunity missed after a slip'}
                  >
                    <b>{totals[0]}</b>
                    <span style={{ color: great ? '#6acbff' : '#ff936e' }}>
                      {great ? '!' : '×'} {name}
                    </span>
                    <b>{totals[1]}</b>
                  </div>
                )
              }
              const sample = grades.find((g) => g?.name === name)
              if (!sample && ['Brilliant', 'Checkmate'].includes(name)) return null
              const totals = (['w', 'b'] as Color[]).map(
                (c) => grades.filter((g, i) => g?.name === name && line.moves[i].color === c).length,
              )
              return (
                <div key={name}>
                  <b>{totals[0]}</b>
                  <span style={{ color: sample?.color ?? qualityColors[qualityNames.indexOf(name)] }}>
                    {sample?.label ?? qualitySymbols[qualityNames.indexOf(name)]} {name}
                  </span>
                  <b>{totals[1]}</b>
                </div>
              )
            })}
          </div>
          <Breakdown line={line} grades={grades} />
          {!!n && !following && <MaiaCheck line={line} go={i=>{set(i);setReply(false);summarize(false)}}/>}
          <CopyTools line={line} idx={idx} />
          <h3>Biggest drops in winning chances</h3>
          <div className="moments">
            {grades
              .flatMap((g, i) => (g && g.loss >= 1 ? [{ g, i }] : []))
              .sort((a, b) => b.g.loss - a.g.loss)
              .slice(0, 4)
              .map(({ g, i }) => {
                const m = line.moves[i]
                return (
                  <button
                    key={i}
                    onClick={() => {
                      set(i + 1)

                      setReply(false)
                      summarize(false)
                    }}
                  >
                    <strong>
                      {m.num}
                      {m.color === 'w' ? '.' : '...'} {m.san}{' '}
                      <span style={{ color: g.color }}>{g.label}</span>
                    </strong>
                    <span>Best {g.best}</span>
                    <b>−{g.loss.toFixed(1)} pp</b>
                  </button>
                )
              })}
          </div>
          <p>
            Select a move to review it. Losses are in percentage points.{' '}
            {count < n ? 'The scorecard updates as analysis runs.' : ''}
          </p>
        </Modal>
      )}
      {inspecting && (
        <Inspector
          fen={fen}
          bottom={bottom}
          prefs={prefs}
          cfg={cfg}
          close={() => inspect(false)}
          line={line}
          grades={grades}
        />
      )}
      {guide && (
        <Modal title="How review works" close={() => help(false)}>
          <p>
            <BookOpen size={16} /> Book moves follow a recorded Lichess opening line from the starting
            position. The engine still grades each move independently. Great and Miss highlight a strong
            conversion or a missed opportunity after an opponent’s slip.
          </p>
          {study && (
            <>
              <p>
                <b>Move quality</b> samples up to five legal moves from a quick Stockfish search. It favors a
                mix of grades and fills gaps with the strongest remaining moves. The full review may change
                the grade after searching deeper.
              </p>
              <div className="gradeKey">
                {qualityNames.map((name, i) => (
                  <span key={name} style={{ color: qualityColors[i] }}>
                    {qualitySymbols[i]} {name}
                  </span>
                ))}
              </div>
              <p>
                <b>Engine picks</b> ranks the selected opponent’s choices. Numbers show rank. Arrow colors
                show Stockfish grades. Percentages estimate which moves a human might play.
              </p>
            </>
          )}
          <p>
            A double exclamation mark flags a possible brilliant sacrifice when the top move offers material
            and keeps a playable position. Knightly uses its own heuristic. Stockfish 19 Lite evaluates each
            recorded position to the selected depth or time limit (120, 220 or 900 ms). Positive scores favor
            White. M indicates a forced mate.
          </p>
          <p>
            Grades use the estimated drop in winning chances, in percentage points (pp). A move that leaves a winning position but loses a detected forced mate gets at least an Inaccuracy. Recheck searches both positions up to depth 22 or 18 seconds each. Accuracy averages a score per move that
            falls as the loss grows. These are Knightly estimates and may change with search depth.
          </p>
          <p>
            Move review lets you play a variation for either color. Select the best move for the player to try a
            replacement. Move pieces for both colors, use Best move to follow the engine, or choose Return to
            game to leave your variation. The recorded game stays unchanged.
          </p>
          <p>
            Maia and Human Coach show estimated move probabilities. Personality adjusts those estimates by
            playing style. Stockfish shows up to five scored lines. Stockfish Elo shows its rating-limited
            choice.
          </p>
        </Modal>
      )}
    </>
  )
}
