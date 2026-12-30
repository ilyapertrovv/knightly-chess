import { hosted } from './Account'
import { botLabel, botPicks, botLine, positionFor, enginePick } from './ArenaPicks'
import type { Candidate } from './engine'
import { EvaluationBar } from './EvaluationBar'
import { Swords, Trophy, ChevronLeft, ChevronRight } from 'lucide-react'
import { logBattle } from './standings'
import { roster, preset } from './roster'
import { Victory } from './Victory'
import { schedule } from './league'
import { useRef, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Chess, type Color } from 'chess.js'
import { Board } from './Board'
import { EnginePicker } from './Compare'
import { OpeningChoice } from './OpeningChoice'
import { Moves } from './controls'
import { type Prefs, PlayerStrip } from './players'
import { remainingDelay } from './league'
import { grade } from './Analysis'
import { explain } from './explain'
import { scoreFor, choose, suggestions, spectator, newArenaGame, whiteScore, type Eval } from './engine'
import {
  type Line,
  type Match,
  type Config,
  fenAt,
  colorName,
  toChess,
  outcome,
  plyOf,
  save,
  read,
} from './game'
import { type Seat, type Played, fixtures, table, seed, title } from './league'
// Legacy Arena saved engine scores in the starting side's frame on odd plies.
// Terminal entries are absolute scores from chess.js and need no conversion.
export function restoreScores(entries: (Eval | undefined)[], normalized = false) {
  return entries.map((e, i) =>
    !normalized && i % 2 && e?.pv.length
      ? { ...e, cp: -e.cp, mate: e.mate === undefined ? undefined : -e.mate }
      : e,
  )
}
// Build each line on its own board, never the live game.
export function arenaLine(line: Line, index: number, score?: Eval) {
  const board = new Chess(fenAt(line, index))
  const moves: Line['moves'] = []
  for (const uci of score?.pv.slice(0, 6) ?? []) {
    try {
      moves.push(plyOf(board.move(uci)))
    } catch {
      break
    }
  }
  return moves
}
// A displayed suggestion belongs to one bot and one exact history.
function usePicks(line: Line, ply: number | undefined, cfg: Config, score: Eval | undefined) {
  const [retry, reload] = useState(0)
  const request =
    ply === undefined || cfg.mode === 'max' || !score?.pv.length
      ? undefined
      : JSON.stringify({ ...positionFor(line, ply), cfg })
  const [data, set] = useState<{ key: string; rows: Candidate[]; failed?: boolean }>()
  useEffect(() => {
    if (!request) return
    const { fen, prior, cfg } = JSON.parse(request)
    const ac = new AbortController()
    set(undefined)
    botPicks(cfg, fen, prior, ac.signal)
      .then((rows) => {
        if (!ac.signal.aborted) set({ key: request, rows, failed: !rows.length })
      })
      .catch(() => {
        if (!ac.signal.aborted) set({ key: request, rows: [], failed: true })
      })
    return () => ac.abort()
  }, [request, retry])
  const result = request && data?.key === request ? data : undefined
  const rows =
    ply === undefined ? [] : cfg.mode === 'max' ? enginePick(fenAt(line, ply), score) : (result?.rows ?? [])
  return { rows, failed: !!result?.failed, retry: () => reload((r) => r + 1) }
}
type Props = {
  champions?: boolean
  cfg: Config
  prefs: Prefs
  games: Match[]
  review: (line: Line) => void
  nav: ReactNode
}
const formats = ['Duel', 'Paired match', 'Tournament', 'Champions League', 'Past self'] as const
export function Arena({ champions, cfg, prefs, games, review, nav }: Props) {
  const leagueAvailable = !hosted || prefs.tier === 'Diamond'
  type Season = {
    number: number
    players: Seat[]
    pgn: string
    history: Played[]
    line: Line
    whiteScores?: boolean
    scores: (Eval | undefined)[]
    started: boolean
  }
  const [saved, remember] = useState(() => {
    const data = read<Season | null>('season', null)
    return data
      ? { ...data, scores: restoreScores(data.scores ?? [], data.whiteScores), whiteScores: true }
      : null
  })
  const [trophies, award] = useState(() => read<string[]>('trophies', []))
  const [format, select] = useState<(typeof formats)[number]>(champions ? 'Champions League' : 'Duel')
  const league = format === 'Champions League'
  const field = [...roster.filter((_, i) => i % 3 !== 1), ...roster.filter((_, i) => i % 3 === 1)].map(
    ({ style }) => ({ cfg: preset(cfg, style), best: false }),
  )
  const initialSeats: Seat[] = [
    { cfg: { ...cfg, mode: 'maia', maia: 1500 }, best: false },
    { cfg: { ...cfg, mode: 'maia', maia: 2500 }, best: false },
    ...field.slice(0, 22),
  ]
  const [players, edit] = useState<Seat[]>(champions ? (saved?.players ?? field) : initialSeats)
  const [size, resize] = useState(16),
    [cycles, setCycles] = useState(1),
    [pgn, opening] = useState(champions ? (saved?.pgn ?? '') : '')
  const [started, lock] = useState(!!(champions && saved?.started)),
    [running, run] = useState(false),
    [problem, error] = useState('')
  const [history, record] = useState<Played[]>(champions ? (saved?.history ?? []) : []),
    [archive, store] = useState(() => read<Line[]>('arenaRecent', []))
  const [line, update] = useState(() => (champions && saved ? saved.line : seed(''))),
    [scores, score] = useState<(Eval | undefined)[]>(champions ? (saved?.scores ?? []) : [])
  const [inspecting, selectIssue] = useState<number>()
  const [reply, showReply] = useState(false)
  const [step, seek] = useState(0)
  const [playing, animate] = useState(false)
  const [maxView, compareMax] = useState(false)
  const [choice, pickMove] = useState(0)
  const [continuation, extend] = useState<{ key: string; moves: Line['moves']; failed?: boolean }>()
  function inspect(i?: number, after = false) {
    selectIssue(i)
    showReply(after)
    seek(0)
    animate(false)
    compareMax(false)
    pickMove(0)
  }
  const [seatIndex, pickSeat] = useState(0)
  const season = saved?.number ?? 1
  function selectFormat(next: typeof format) {
    if (next === 'Champions League' && !leagueAvailable) {
      window.dispatchEvent(new Event('knightlyPlans'))
      return
    }
    inspect(undefined)
    unavailable(false)
    error('')
    run(false)
    const restore = next === 'Champions League' ? saved : null
    if (league || next === 'Champions League') {
      edit(restore?.players ?? (next === 'Champions League' ? field : initialSeats))
      opening(restore?.pgn ?? '')
      update(restore?.line ?? seed(''))
      score(restore?.scores ?? [])
      record(restore?.history ?? [])
      lock(!!restore?.started)
    }
    pickSeat(0)
    select(next)
  }
  const [speed, pace] = useState(() => read<number>('arenaSpeed', 2))
  const [pauseOnBlunder, setPauseOnBlunder] = useState(() => read('arenaPauseOnBlunder', false))
  const [offline, unavailable] = useState(false)
  const n = line.moves.length,
    root = inspecting === undefined ? n : inspecting + Number(reply),
    ev = scores[root]
  const grades = useMemo(
    () =>
      line.moves.map((_, i) =>
        scores[i] && scores[i + 1] ? grade(line, i, scores[i]!, scores[i + 1]!) : undefined,
      ),
    [line, scores],
  )
  const recentGrade = grades[n - 1],
    last = line.moves[n - 1]
  const visibleSince = useRef(0)
  useEffect(() => {
    visibleSince.current = performance.now()
  }, [line, running])
  const ready = !!scores[n] || offline
  const self = format === 'Past self',
    series = league || format === 'Tournament' || format === 'Paired match'
  const count = league ? 16 : format === 'Tournament' ? size : 2,
    order = league
        ? schedule(count)
        : series
          ? fixtures(count, cycles)
          : [{ w: 0, b: 1 }]
  const initial = useMemo(() => seed(pgn), [pgn])
  const b = useMemo(() => toChess(line), [line]),
    end = outcome(b)
  const index = Math.min(history.length, order.length - 1),
    pair = order[index]
  const result =
    end ??
    (series && line.moves.length - initial.moves.length >= 300
      ? { result: '1/2-1/2', reason: '150-move tournament limit' }
      : undefined)
  const complete = history.length === order.length
  const trouble = grades.flatMap((g, i) =>
    g && ['Inaccuracy', 'Mistake', 'Blunder'].includes(g.name) ? [i] : [],
  )
  const issue = inspecting ?? trouble.at(-1)
  const correction = issue !== undefined ? grades[issue] : undefined
  const issuePosition = issue === undefined ? -1 : trouble.indexOf(issue)
  const configs = useMemo(
    () =>
      self
        ? { w: { ...cfg, mode: 'maia' as const }, b: { ...cfg, mode: 'maia' as const } }
        : { w: players[pair.w].cfg, b: players[pair.b].cfg },
    [self, cfg, players, pair.w, pair.b],
  )
  const mover = issue === undefined ? 'w' : line.moves[issue].color
  const responder = mover === 'w' ? 'b' : 'w'
  const before = usePicks(line, issue, configs[mover], issue === undefined ? undefined : scores[issue])
  const replyAt = issue === undefined ? undefined : issue + 1
  const after = usePicks(
    line,
    replyAt,
    configs[responder],
    replyAt === undefined ? undefined : scores[replyAt],
  )
  const selected = reply ? after : before
  const selectedBot = configs[reply ? responder : mover]
  const engineView = maxView || selectedBot.mode === 'max'
  const chosen = selected.rows[choice]
  const previewKey =
    inspecting !== undefined && !engineView && chosen
      ? JSON.stringify({ ...positionFor(line, root), uci: chosen.uci, configs })
      : undefined
  useEffect(() => {
    if (!previewKey) return
    const ac = new AbortController()
    const { fen, prior, uci, configs } = JSON.parse(previewKey)
    botLine(configs, fen, prior, uci, ac.signal)
      .then((moves) => {
        if (!ac.signal.aborted) extend({ key: previewKey, moves })
      })
      .catch(() => {
        if (!ac.signal.aborted) extend({ key: previewKey, moves: [], failed: true })
      })
    return () => ac.abort()
  }, [previewKey])
  const follow = previewKey && continuation?.key === previewKey ? continuation : undefined
  const variation = useMemo(
    () =>
      inspecting === undefined
        ? []
        : engineView
          ? arenaLine(line, root, ev)
          : follow?.moves.length
            ? follow.moves
            : chosen
              ? [plyOf(new Chess(fenAt(line, root)).move(chosen.uci))]
              : [],
    [line, inspecting, engineView, chosen?.uci, follow, root, ev],
  )
  const shown = variation.slice(0, step)
  const visibleFen = shown.at(-1)?.fen ?? fenAt(line, root)
  const visibleMove = shown.at(-1) ?? line.moves[root - 1]
  const played = inspecting === undefined ? line.moves : [...line.moves.slice(0, root), ...shown]
  function inspectError(i: number, after = grades[i]?.name === 'Blunder' && !!scores[i + 1]?.pv.length) {
    run(false)
    inspect(i, after)
  }
  useEffect(() => {
    if (!playing) return
    if (step >= variation.length) {
      animate(false)
      return
    }
    const timer = setTimeout(() => seek((s) => s + 1), 1000)
    return () => clearTimeout(timer)
  }, [step, playing, variation.length])
  // Trigger only when a move has just been evaluated, never on resume.
  useEffect(() => {
    if (running && pauseOnBlunder && recentGrade?.name === 'Blunder' && !result && !self)
      inspectError(n - 1)
  }, [line, recentGrade])
  const standings = table(players.slice(0, count), history)
  useEffect(() => {
    if (!league || !started) return
    const blank = seed('')
    const snapshot = {
      whiteScores: true,
      number: season,
      players,
      pgn,
      line,
      scores,
      started,
      history: history.map((g) => ({ ...g, line: { ...blank, result: g.line.result } })),
    }
    remember(snapshot)
    if (!save('season', snapshot)) error('Storage full. League progress could not be saved.')
    if (complete && trophies.length < season) {
      const list = [...trophies, standings[0].name]
      award(list)
      save('trophies', list)
    }
  }, [league, started, line, scores, history])
  function advance() {
    const promoted = standings.slice(0, 8).map((s) => players[s.id])
    const bench = players.slice(16)
    const relegated = standings.slice(8).map((s) => players[s.id])
    const next = {
      whiteScores: true,
      number: season + 1,
      players: [...promoted, ...bench, ...relegated],
      pgn,
      history: [],
      scores: [],
      started: false,
      line: initial,
    }
    remember(next)
    save('season', next)
    edit(next.players)
    reset()
  }
  const name = (c: Color) => (self ? (c === 'w' ? 'You' : 'Past self') : title(players[pair[c]]))
  const memory = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const g of games)
      if (!g.config.local && g.side === 'b')
        g.moves.forEach((m, i) => {
          if (m.color !== 'b') return
          const key = fenAt(g, i).split(' ').slice(0, 4).join(' ')
          map.set(key, [...(map.get(key) ?? []), m.uci])
        })
    return map
  }, [games])
  function push(uci: string, ms?: number) {
    const item = plyOf(new Chess(b.fen()).move(uci))
    update({ ...line, players: { w: name('w'), b: name('b') }, moves: [...line.moves, { ...item, ms }] })
  }
  // Reuse the displayed first choice instead of sampling the rated engine twice.
  const useReply =
    !!scores[n]?.pv.length &&
    replyAt === n &&
    !self &&
    players[pair[b.turn()]].best &&
    !offline &&
    !after.failed
  const ratedReply = useReply ? after.rows[0]?.uci : undefined
  useEffect(() => {
    if (useReply && !ratedReply) return
    if (!running || !ready || result || (self && b.turn() === 'w')) return
    const ac = new AbortController()
    const play = async () => {
      const start = performance.now(),
        seat = players[pair[b.turn()]]
      const known = self ? memory.get(b.fen().split(' ').slice(0, 4).join(' ')) : undefined
      const player = self ? { ...cfg, mode: 'maia' as const } : seat.cfg
      const uci = known?.length
        ? known[Math.floor(Math.random() * known.length)]
        : seat.best && !self
          ? (ratedReply ??
            (
              await suggestions(
                player,
                b.fen(),
                [line.base, ...line.moves.map((m) => m.fen)].slice(-8, -1),
                ac.signal,
              )
            )[0].uci)
          : await choose(player, line, ac.signal, 1200, true)
      const wait = remainingDelay(speed, performance.now() - visibleSince.current)
      if (wait > 0) await new Promise((ok) => setTimeout(ok, wait))
      if (!ac.signal.aborted) push(uci, performance.now() - start)
    }
    play().catch(() => {
      if (!ac.signal.aborted) {
        run(false)
        error('Engine unavailable. Resume to retry.')
      }
    })
    return () => ac.abort()
  }, [running, line, ready, speed, useReply, ratedReply])
  useEffect(() => {
    if (!started || ready) return
    const ac = new AbortController()
    const put = (entry: Eval) => {
      if (!ac.signal.aborted)
        score((prev) => {
          const copy = prev.slice(0, n)
          copy[n] = entry
          return copy
        })
    }
    const known = scoreFor(b)
    if (known) put(known)
    else
      spectator
        .search(
          line.base + (n ? ' moves ' + line.moves.map((m) => m.uci).join(' ') : ''),
          { ms: 450 },
          ac.signal,
        )
        .then((r) => put(r.lines[0]))
        .catch(() => {
          if (!ac.signal.aborted) unavailable(true)
        })
    return () => ac.abort()
  }, [line, started, ready])
  useEffect(() => {
    if (!result || !running || !ready) return
    const finish = () => {
      const finished = { ...line, ...result }
      const next = [...history, { ...pair, line: finished, reason: result.reason }]
      const recent = [finished, ...archive].slice(0, 30)
      record(next)
      store(recent)
      if (!self && !logBattle(finished)) error('Storage full. Ranking could not be saved.')
      save('arenaRecent', recent)
      if (next.length === order.length) {
        run(false)
        return
      }
      newArenaGame()
      score([])
      update({ ...initial })
    }
    if (index === order.length - 1) {
      finish()
      return
    }
    const timer = setTimeout(finish, speed * 1000)
    return () => clearTimeout(timer)
  }, [line, running, ready, speed])
  function reset() {
    inspect(undefined)
    pickSeat(0)
    score([])
    unavailable(false)
    lock(false)
    run(false)
    error('')
    record([])
    update(initial)
  }
  function configure(i: number, patch: Partial<Seat>) {
    edit(players.map((p, j) => (i === j ? { ...p, ...patch } : p)))
  }
  function swap() {
    edit([players[1], players[0], ...players.slice(2)])
  }

  return (
    <>
      <section className="left">
        <PlayerStrip name={name('b')} color="b" base={line.base} played={played} review />
        <div className="boardBox watchBoard">
          <EvaluationBar
            key={String(started) + '-' + index}
            enabled={started && !offline}
            value={ev}
            caption={step ? 'Line start · White evaluation' : 'White evaluation'}
          />
          <Board
            mark={inspecting === undefined ? recentGrade : undefined}
            arrow={inspecting !== undefined ? variation[step]?.uci : undefined}
            {...prefs}
            bottom="w"
            helpers
            last={visibleMove?.uci}
            fen={visibleFen}
            move={running && ready && self && !result && b.turn() === 'w' ? push : undefined}
          />
          {complete && inspecting === undefined && (series || result?.result !== '1/2-1/2') && (
            <Victory
              title={
                series
                    ? standings[0].name + ' wins'
                  : result?.result === '1-0'
                    ? 'White wins'
                    : 'Black wins'
              }
            />
          )}
        </div>
        <PlayerStrip name={name('w')} color="w" base={line.base} played={played} review />
      </section>
      <section className="panel arenaPanel">
        {nav}
        <div className="row between">
          <h2 className="row">
            <Swords size={19} /> Arena
          </h2>
            <select
              aria-label="Arena format"
              disabled={started}
              value={format}
              onChange={(e) => selectFormat(e.target.value as typeof format)}
            >
              {formats.map((f) => (
                <option key={f} disabled={f === 'Past self' && !memory.size}>
                  {f}
                </option>
              ))}
            </select>
        </div>
        {!started && !league && (
          <button className="leagueLaunch" onClick={() => selectFormat('Champions League')}>
            <span className="row">
              <Trophy size={16} /> Champions League
            </span>{' '}
            · 16 bots <span>{leagueAvailable ? (saved?.started ? 'Resume' : 'Enter') : 'Diamond'} →</span>
          </button>
        )}
        {league && (
          <div className="watchReport">
            <strong className="row">
              <Trophy size={16} /> Champions League · Season {season}
            </strong>
            <small>
              16 bots · 15 rounds · 120 games. Top eight stay, eight challengers join next season. Ties
              favor more wins, then seed. Progress saves on this device.
            </small>
            {!!trophies.length && (
              <details>
                <summary>Champions · {trophies.length}</summary>
                {trophies.map((t, i) => (
                  <p key={i}>
                    Season {i + 1} · {t}
                  </p>
                ))}
              </details>
            )}
            {complete && (
              <button className="primary" onClick={advance}>
                Start next season →
              </button>
            )}
          </div>
        )}
        <div className="speedChoice">
          <span>Move speed</span>
          {[1, 2, 5, 10].map((s) => (
            <button
              key={s}
              aria-pressed={speed === s}
              onClick={() => {
                pace(s)
                save('arenaSpeed', s)
              }}
            >
              {s} sec
            </button>
          ))}
        </div>
        {!self && (
          <label className="arenaPause">
            <input
              type="checkbox"
              checked={pauseOnBlunder}
              onChange={(e) => {
                setPauseOnBlunder(e.target.checked)
                save('arenaPauseOnBlunder', e.target.checked)
              }}
            />{' '}
            Pause and show the bot’s reply on blunders
          </label>
        )}
        {started && (
          <div className="watchReport" aria-live="polite">
            <div className="row between">
              <strong title="Full Stockfish 19 with no Elo limit, 450 ms per position">
                Stockfish 19 Max · Evaluation
              </strong>
              <span>{ev ? 'Depth ' + ev.depth : offline ? 'Unavailable' : 'Analyzing…'}</span>
            </div>
            {correction && issue !== undefined && (
              <div className="arenaAdvice" key={issue}>
                <div className="adviceTitle">
                  <b style={{ color: correction.color }}>
                    {line.moves[issue].num}
                    {line.moves[issue].color === 'w' ? '. ' : '… '}
                    {line.moves[issue].san} · {correction.name}
                  </b>
                  {inspecting === undefined ? (
                    <button onClick={() => inspectError(issue, !!scores[issue + 1]?.pv.length)}>
                      Show on board
                    </button>
                  ) : (
                    <button onClick={() => inspect()}>Back to game</button>
                  )}
                </div>
                <div className="adviceOptions">
                  {([false, true] as const).map((isReply) => {
                    const side = isReply ? responder : mover,
                      bot = configs[side],
                      options = isReply ? after : before
                    const first = options.rows[0]
                    if (isReply && !scores[issue + 1]?.pv.length) return null
                    return (
                      <button
                        key={side}
                        aria-pressed={inspecting !== undefined && reply === isReply}
                        onClick={() => {
                          inspectError(issue, isReply)
                          if (options.failed) options.retry()
                        }}
                      >
                        <small>
                          {colorName(side)} ·{' '}
                          {isReply
                            ? 'Best reply'
                            : first?.san === line.moves[issue].san
                              ? 'Top pick'
                              : 'Instead'}
                        </small>
                        <strong>{first?.san ?? (options.failed ? 'Retry' : '…')}</strong>
                        <span>{botLabel(bot)}</span>
                      </button>
                    )
                  })}
                </div>
                {inspecting === undefined &&
                  after.rows.length > 1 &&
                  after.rows[0].detail.endsWith('%') && (
                    <button className="likelyMoves" onClick={() => inspectError(issue, true)}>
                      <span>{colorName(responder)} · Estimated move frequency</span>
                      <b>{after.rows.map((c) => c.san + ' ' + c.detail).join('  ')}</b>
                    </button>
                  )}
                <div className="arenaBrowse">
                  <button
                    disabled={issuePosition <= 0}
                    aria-label="Previous missed move"
                    onClick={() => inspectError(trouble[issuePosition - 1])}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span>
                    Missed moves · {issuePosition + 1} / {trouble.length}
                  </span>
                  <button
                    disabled={issuePosition >= trouble.length - 1}
                    aria-label="Next missed move"
                    onClick={() => inspectError(trouble[issuePosition + 1])}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
            {inspecting !== undefined ? (
              <>
                <div className="pickSource">
                  <b>
                    {engineView ? 'Stockfish 19 Max' : botLabel(selectedBot)} ·{' '}
                    {reply ? 'Reply' : 'Before the move'}
                  </b>
                  {selectedBot.mode !== 'max' && (
                    <button
                      onClick={() => {
                        seek(0)
                        animate(false)
                        compareMax(!maxView)
                      }}
                    >
                      {maxView ? 'Back to bot' : 'Compare Max'}
                    </button>
                  )}
                </div>
                {!engineView && selected.rows.length > 1 && (
                  <div className="botChoices">
                    {selected.rows.map((item, i) => (
                      <button
                        key={item.uci}
                        aria-pressed={choice === i}
                        onClick={() => {
                          seek(0)
                          animate(false)
                          pickMove(i)
                        }}
                      >
                        {item.san} {item.detail.endsWith('%') && <span>{item.detail}</span>}
                      </button>
                    ))}
                  </div>
                )}
                {!engineView && selected.rows[0]?.detail.endsWith('%') && (
                  <small>Estimated move frequency at this rating</small>
                )}
                {variation.length > 0 ? (
                  <>
                    <div className="lineControls">
                      <button
                        disabled={!!previewKey && !follow}
                        onClick={() => {
                          if (step >= variation.length) seek(0)
                          animate(!playing)
                        }}
                      >
                        {playing ? 'Pause line' : step >= variation.length ? 'Replay' : 'Play line'}
                      </button>
                      <button
                        aria-pressed={step === 0}
                        onClick={() => {
                          animate(false)
                          seek(0)
                        }}
                      >
                        Start
                      </button>
                      {variation.map((m, i) => (
                        <button
                          key={i}
                          aria-pressed={step === i + 1}
                          onClick={() => {
                            animate(false)
                            seek(i + 1)
                          }}
                        >
                          {m.num}
                          {m.color === 'w' ? '.' : '…'}
                          {m.san}
                        </button>
                      ))}
                    </div>
                    <small>
                      {variation[step]
                        ? explain(visibleFen, variation[step].uci)
                        : 'End of preview. Replay or go back to the game.'}
                    </small>
                    {follow?.failed && <small>Further moves unavailable.</small>}
                  </>
                ) : (
                  <small>{selected.failed ? 'Select the bot again to retry.' : 'Finding moves…'}</small>
                )}
                <small>
                  White evaluation · {line.moves[inspecting].san} · {whiteScore(scores[inspecting]!)} →{' '}
                  {whiteScore(scores[inspecting + 1]!)}
                </small>
              </>
            ) : recentGrade && last ? (
              <>
                <div className="row between">
                  <b style={{ color: recentGrade.color }}>
                    {colorName(last.color)} · {last.san} {recentGrade.label} {recentGrade.name}
                  </b>
                  <span>
                    {whiteScore(scores[n - 1]!)} → {whiteScore(scores[n]!)}
                  </span>
                </div>
                <small>
                  {recentGrade.loss >= 1
                    ? colorName(last.color) +
                      ' lost ' +
                      recentGrade.loss.toFixed(1) +
                      ' points in estimated winning chances'
                    : recentGrade.best === last.san
                      ? 'Stockfish’s top choice'
                      : 'Little change in winning chances'}
                </small>
              </>
            ) : offline ? (
              <button className="link" onClick={() => unavailable(false)}>
                Retry evaluation
              </button>
            ) : (
              <small>{ev ? 'Ready to grade the next move.' : 'Checking this position…'}</small>
            )}
          </div>
        )}
        {!started ? (
          <>
            {self ? (
              <p>Play White against your saved Black moves. Maia fills unfamiliar positions.</p>
            ) : (
              <>
                <div className="row between">
                  {league ? (
                    <b>Season lineup</b>
                  ) : format === 'Tournament' ? (
                    <label>
                      Bots{' '}
                      <select
                        value={size}
                        onChange={(e) => {
                          resize(+e.target.value)
                          pickSeat(0)
                        }}
                      >
                        {[3, 4, 6, 8, 10, 12, 16, 20, 24].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <button className="link" onClick={swap}>
                      ⇄ Swap colors
                    </button>
                  )}
                  {league ? null : series ? (
                    <label>
                      Games per pair{' '}
                      <select value={cycles} onChange={(e) => setCycles(+e.target.value)}>
                        {[1, 2, 3, 5].map((n) => (
                          <option key={n} value={n}>
                            {2 * n}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <button className="link" onClick={() => select('Paired match')}>
                      Play both colors →
                    </button>
                  )}
                </div>
                {count > 4 && (
                  <div className="lineup">
                    {players.slice(0, count).map((p, i) => (
                      <button key={i} aria-pressed={seatIndex === i} onClick={() => pickSeat(i)}>
                        {i + 1}. {title(p)}
                      </button>
                    ))}
                  </div>
                )}
                <div className="engineSelectors" style={count > 4 ? { gridTemplateColumns: '1fr' } : {}}>
                  {players.slice(0, count).map((p, i) =>
                    count > 4 && seatIndex !== i ? null : (
                      <fieldset className="duelist" key={i}>
                        <legend>{count === 2 ? (i ? '♟ Black' : '♙ White') : 'Bot ' + (i + 1)}</legend>
                        <EnginePicker cfg={p.cfg} change={(cfg) => configure(i, { cfg })} />
                        <select
                          aria-label={'Bot ' + (i + 1) + ' move choice'}
                          value={p.best ? 'best' : 'normal'}
                          onChange={(e) => configure(i, { best: e.target.value === 'best' })}
                        >
                          <option value="normal">Normal play</option>
                          <option value="best">Best at Elo</option>
                        </select>
                      </fieldset>
                    ),
                  )}
                </div>
                <small>
                  Normal uses the bot’s usual choices. Best uses its first suggestion. Ratings vary by
                  model.
                  {league
                    ? ' One game per pair.'
                    : series
                      ? ' Each pairing swaps colors. Draw after 150 full moves.'
                      : ''}
                </small>
              </>
            )}
            <OpeningChoice
              value={pgn}
              onChange={(v) => {
                opening(v)
                update(seed(v))
              }}
            />
            {pgn && <small>{pgn}</small>}
          </>
        ) : (
          <>
            <div className="row between">
              <b>
                {inspecting !== undefined
                  ? reply
                    ? 'Reviewing best reply'
                    : 'Reviewing missed move'
                  : (result?.reason ?? (running ? colorName(b.turn()) + ' to move' : 'Paused'))}
              </b>
              <small>
                {step
                  ? 'Line start · ' + (ev ? whiteScore(ev) : '…')
                  : (result?.result ?? 'White eval ' + (ev ? whiteScore(ev) : '…'))}
              </small>
            </div>
            {series && (
              <div className="scoreTable">
                <strong>
                  {league ? 'Round ' + (1 + Math.floor(index / 8)) + ' · ' : ''}Game {index + 1} /{' '}
                  {order.length}
                </strong>
                <div>
                  <span>Player</span>
                  <span>W / D / L</span>
                  <span>Pts</span>
                </div>
                {standings.map((s, rank) => (
                  <div key={s.id}>
                    <span>
                      {rank + 1}. {s.name}
                      <small>
                        Wins as White {s.white} · Black {s.black}
                      </small>
                    </span>
                    <span>
                      {s.win} / {s.draw} / {s.loss}
                    </span>
                    <b>{s.points}</b>
                  </div>
                ))}
              </div>
            )}
            <small>
              {series
                ? 'Tap a flagged move to see the best alternative.'
                : 'Choose a move to rewind and resume.'}
            </small>
            <Moves
              showEnginePick={false}
              line={line}
              grades={grades}
              idx={inspecting === undefined ? n : inspecting + 1}
              set={(idx) => {
                if (idx > 0 && trouble.includes(idx - 1)) {
                  inspectError(idx - 1)
                  return
                }
                if (series || idx < initial.moves.length || idx >= line.moves.length) return
                run(false)
                inspect(undefined)
                record([])
                score(scores.slice(0, idx + 1))
                update({ ...line, moves: line.moves.slice(0, idx) })
              }}
            />
          </>
        )}
        {problem && <p>{problem}</p>}
        {(
          <div className="actions">
            {started && (
              <button
                onClick={() => {
                  if (league) {
                    run(false)
                    selectFormat('Duel')
                  } else reset()
                }}
              >
                {league ? 'Save & exit' : 'New setup'}
              </button>
            )}
            {complete ? (
              <button className="primary" onClick={() => review({ ...line, ...result })}>
                Review
              </button>
            ) : (
              <button
                className="primary"
                onClick={() => {
                  inspect(undefined)
                  if (!started) newArenaGame()
                  error('')
                  lock(true)
                  run(!running)
                }}
              >
                {running
                  ? 'Pause'
                  : started
                    ? 'Resume'
                    : series
                      ? 'Start ' + order.length + ' games'
                      : 'Start battle'}
              </button>
            )}
          </div>
        )}
        {!!archive.length && (
          <details className="openingChoice">
            <summary>Recent battles · {archive.length}</summary>
            <div>
              {archive.map((game, i) => (
                <button key={i} disabled={running} onClick={() => review(game)}>
                  {game.players.w} vs {game.players.b} · {game.result}
                </button>
              ))}
            </div>
          </details>
        )}
      </section>
    </>
  )
}
