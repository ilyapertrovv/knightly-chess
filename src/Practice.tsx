import { GraduationCap } from 'lucide-react'
import { Flair } from './Flair'
import { cue } from './sound'
import { Badge, Jewel } from './Plans'
import { evolve } from './roster'
import { Victory } from './Victory'
import { seed } from './league'
import { checkIdea } from './challenge'
import { guides, plan, tacticalLine } from './Guides'
import { explain } from './explain'
import { chance, fast, scoreFor } from './engine'
import { bookLength } from './bookLines'
import { clack } from './sound'
import { ModeTabs, ClockSelect, PanelInfo } from './MatchTools'
import { Online } from './Online'
import { clubTurn } from './engine'
import { openingFor } from './openings'
import { useMemo, useCallback, useEffect, useState, useRef } from 'react'
import {
  Clock3,
  Flag,
  Undo2,
  Pause,
  Play,
  ChartNoAxesCombined,
  Download,
  RefreshCcw,
  ChevronRight,
} from 'lucide-react'
import { Chess, type Color } from 'chess.js'
import {
  type Config,
  type Match,
  type Times,
  fenAt,
  opponent,
  other,
  rating,
  clocks,
  clockName,
  startTimes,
  toChess,
  outcome,
  plyOf,
  download,
  colorName,
} from './game'
import { choose, prepare } from './engine'
import { LiveBoard } from './LiveBoard'
import { PlayerStrip, useArrows, type Prefs } from './players'
import { Moves, Steps, Modal } from './controls'
import { Setup } from './Setup'
import { newMatch } from './game'
export type Running = { match: Match; times: Times }
type Props = {
  prefs: Prefs
  cfg: Config
  change: (c: Config) => void
  play?: Running
  archive: (m: Match) => void
  update: (g?: Running) => void
  review: (m: Match) => void
  paused: boolean
  pause: (v: boolean) => void
}
export function Practice({ prefs, cfg, change, play, update, review, paused, pause, archive }: Props) {
  const m = play?.match
  const config = m?.config ?? cfg
  const [flip, setFlip] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [notice, notify] = useState('')
  const [modal, dialog] = useState<'resign' | 'new'>()
  const [cursor, seek] = useState<number>()
  const [now, setNow] = useState(Date.now)
  const epoch = useRef(now)
  const mounted = useRef(true)
  useEffect(
    () => () => {
      mounted.current = false
    },
    [],
  )
  const n = m?.moves.length ?? 0,
    idx = cursor === undefined ? n : Math.min(n, cursor)
  useArrows(idx, seek, n, !!cfg.online && !m)
  const prefix = useMemo(
    () => seed(!cfg.local && !cfg.online ? (cfg.opening ?? '') : ''),
    [cfg.opening, cfg.local, cfg.online],
  )
  const current = m ? fenAt(m) : (!cfg.local && cfg.startFen) || fenAt(prefix)
  const turn = current.split(' ')[1] as Color
  const user = m?.side ?? (config.side === 'b' ? 'b' : 'w')
  const local = config.local
  const natural = prefs.flags?.white
    ? 'w'
    : m && local && config.autoFlip
      ? (fenAt(m, idx).split(' ')[1] as Color)
      : user
  const bottom = flip ? other(natural) : natural
  const timed = !!clocks[config.time].min
  const active = !!m && !m.result && !paused && !error
  const elapsed = () => Math.max(0, Date.now() - epoch.current)
  const available = (t = elapsed()): Times => {
    const times = { ...(play?.times ?? startTimes(config)) }
    if (active && timed) times[turn] = Math.max(0, times[turn] - t)
    return times
  }
  const shown = available(Math.max(0, now - epoch.current))
  const end = (loser: Color, reason: string) => {
    if (!m || m.result) return
    const times = available()
    const winner = other(loser)
    const loneKing = !new Chess(current)
      .board()
      .flat()
      .some((p) => p?.color === winner && p.type !== 'k')
    const result = loneKing && reason === 'Time expired' ? '1/2-1/2' : loser === 'w' ? '0-1' : '1-0'
    update({ match: { ...m, reason, result }, times })
    seek(undefined)
    dialog(undefined)
    setError('')
  }
  const commit = (uci: string, lossCp?: number) => {
    if (!active || !m) return
    const times = available()
    if (timed && times[turn] <= 0) {
      end(turn, 'Time expired')
      return
    }
    notify('')
    const b = toChess(m)
    const move = b.move(uci)
    if (timed) times[turn] += clocks[config.time].inc * 1000
    update({
      match: { ...m, moves: [...m.moves, { ...plyOf(move, times), ms: elapsed(), lossCp }], ...outcome(b) },
      times,
    })
    seek(undefined)
  }
  useEffect(() => {
    if (!active || !play) return
    epoch.current = Date.now()
    setNow(epoch.current)
    if (!timed) return
    const clock = setInterval(() => {
      if (elapsed() >= play.times[turn]) {
        clearInterval(clock)
        end(turn, 'Time expired')
      } else setNow(Date.now())
    }, 150)
    return () => clearInterval(clock)
  }, [active, play])
  useEffect(() => {
    if (local || !m || !active || turn === user || !play) return
    const ac = new AbortController()
    const simulator = !!config.startFen && !!config.simulatorSpeed
    const budget = simulator ? (config.mode==='max' ? 800 : config.simulatorSpeed==='quick' ? 165 : 360) : timed ? Math.max(60, Math.floor(play.times[turn] / 25)) : 3000
    const job: Promise<{ uci: string; lossCp?: number }> =
      config.mode === 'clubBot'
        ? clubTurn(config, m, ac.signal, budget, simulator)
        : choose(config, m, ac.signal, budget, simulator).then((uci) => ({ uci }))
    job
      .then(({ uci, lossCp }) => {
        if (!ac.signal.aborted) commit(uci, lossCp)
      })
      .catch((e) => {
        if (!ac.signal.aborted) {
          console.error(e)
          setError('The opponent stopped. Resume to retry.')
          pause(true)
        }
      })
    return () => ac.abort()
  }, [active, play])
  const pauseGame = useCallback(() => {
    if (play && active) {
      const frozen = { ...play.times }
      if (timed) frozen[turn] = Math.max(0, frozen[turn] - elapsed())
      update({ ...play, times: frozen })
      pause(true)
    }
  }, [play, active, timed, turn])
  // Save the clock when the user switches away from Play.
  useEffect(() => {
    function freeze() {
      if (document.visibilityState === 'hidden') pauseGame()
    }
    document.addEventListener('visibilitychange', freeze)
    return () => document.removeEventListener('visibilitychange', freeze)
  }, [pauseGame])
  const onLeave = useRef(pauseGame)
  onLeave.current = pauseGame
  useEffect(() => () => onLeave.current(), [])
  async function start(first?: string) {
    if (busy) return
    notify('')
    setBusy(true)
    setError('')
    try {
      if (!cfg.local) await prepare(cfg)
      if (!mounted.current) return
      respond('')
      writeIdea('')
      submit(false)
      const match = newMatch(cfg, prefs.name),
        times = startTimes(cfg)
      if (!cfg.local && !cfg.startFen && cfg.opening) match.moves = prefix.moves.slice()
      if (first && match.side === 'w') {
        if (timed) times.w += clocks[cfg.time].inc * 1000
        match.moves.push(plyOf(new Chess().move(first), times))
      }
      update({ match, times })
      setFlip(false)
      seek(undefined)
      pause(false)
      // A board move can start a match directly. Only explicit Start / Rematch
      // actions should bring the player back to the top of the page.
      if (!first) window.scrollTo({ top: 0, behavior: 'instant' })
    } catch (e) {
      console.error(e)
      setError('Could not load the engine. Check that all app files are available and retry.')
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  async function resume() {
    if (busy) return
    setBusy(true)
    try {
      if (!config.local) await prepare(config)
      if (mounted.current) {
        setError('')
        pause(false)
        seek(undefined)
      }
    } catch {
      setError('Engine unavailable. Check the app files and retry.')
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  function takeback() {
    if (!m) return
    const remove = !local && turn === user ? 2 : 1
    const moves = m.moves.slice(0, -remove)
    update({ match: { ...m, moves }, times: moves.at(-1)?.remaining ?? startTimes(config) })
    seek(undefined)
  }
  function reset() {
    update()
    pause(false)
    setFlip(false)
    seek(undefined)
    dialog(undefined)
    setError('')
  }
  const row = (side: Color, top = false) => {
    const bot = !local && side !== user
    return (
      <PlayerStrip
        base={m?.base ?? (!local ? cfg.startFen : undefined)}
        played={m?.moves.slice(0, idx)}
        avatar={side === user ? prefs.avatar : undefined}
        opening={m && openingFor(m.moves.slice(0, idx), side)}
        name={local ? (m?.players[side] ?? colorName(side)) : bot ? opponent(config) : prefs.name}
        color={side}
        mode={bot ? config.mode : undefined}
        active={active && turn === side}
        time={timed ? shown[side] : undefined}
        warning={prefs.flags?.warning !== false}
        badge={
          side === user && !local ? (
            <>
              {prefs.flair && <Flair symbol={prefs.symbol} />}
              {prefs.flags?.badges !== false && <Badge tier={prefs.tier} />}
            </>
          ) : null
        }
        extra={prefs.flags?.ratings===false?undefined:bot?rating(config):!local&&prefs.elo!=null?String(prefs.elo):undefined}
        flip={top ? () => setFlip(!flip) : undefined}
        thinking={bot && active && turn === side}
      />
    )
  }
  const status = m?.result
    ? m.result === '1/2-1/2'
      ? 'Draw'
      : local
        ? m.result === '1-0'
          ? 'White won'
          : 'Black won'
        : m.result === (user === 'w' ? '1-0' : '0-1')
          ? 'You won'
          : opponent(config) + ' won'
    : paused
      ? 'Game paused'
      : local
        ? colorName(turn) + ' to move'
        : turn === user
          ? 'Your move'
          : opponent(config) + ' is thinking…'
  const canStart =
    !cfg.startFen &&
    !cfg.opening &&
    config.mode !== 'coach' &&
    !cfg.online &&
    !local &&
    !m &&
    !busy &&
    config.side === 'w'
  const live = active && (local || turn === user) && idx === n
  const coaching = !local && config.mode === 'coach'
  const [idea, writeIdea] = useState(''),
    [submitted, submit] = useState(false),
    [feedback, respond] = useState('')
  const [attempt, propose] = useState<string>()
  const [tip, advise] = useState<{ text: string; better?: string; original?: string }>()
  const mentor = config.mentor ?? 0
  useEffect(() => {
    propose(undefined)
    advise(undefined)
  }, [current, m?.id, paused])
  useEffect(() => {
    if (!coaching || !attempt || !live || (config.challenge && !submitted)) return
    const ac = new AbortController()
    const check = async () => {
      const b = toChess(m!)
      const played = b.move(attempt)
      const before = (await fast.search(current, { depth: 13, ms: 300 }, ac.signal)).lines[0]
      const best = before.pv[0]
      if (ac.signal.aborted) return
      const after = scoreFor(b) ?? (await fast.search(b.fen(), { depth: 13, ms: 300 }, ac.signal)).lines[0]
      if (ac.signal.aborted) return
      const loss = (chance(before.cp) - chance(after.cp)) * (user === 'w' ? 100 : -100)
      if (config.challenge) respond(checkIdea(current, attempt, idea, after.pv[0], mentor))
      propose(undefined)
      if (loss < 5 || attempt === best || b.isCheckmate()) {
        commit(attempt)
        return
      }
      const better = new Chess(current).move(best).san
      const reason =
        mentor === 2
          ? plan(current, best)
          : mentor === 1 && after.pv[0]
            ? 'They can play ' + b.move(after.pv[0]).san + '. ' + explain(played.after, after.pv[0])
            : mentor===0?tacticalLine(current,attempt,after.pv[0],better,loss):explain(current, best)
      advise({
        text:
          played.san +
          ' · ' +
          (loss >= 20 ? 'Blunder' : loss >= 10 ? 'Mistake' : 'Inaccuracy') +
          (mentor===0?' ':'. Try '+better+'. ') +
          reason,
        better: best,
        original: attempt,
      })
    }
    check().catch(() => {
      if (!ac.signal.aborted) {
        propose(undefined)
        advise({ text: 'Coach analysis unavailable. Retry or keep your move.', original: attempt })
      }
    })
    return () => ac.abort()
  }, [attempt, live, current, coaching, submitted])
  const tentative = attempt && live ? new Chess(current).move(attempt) : undefined
  const last = m?.moves[idx - 1]
  useEffect(() => {
    if (m?.result) {
      void clack('end')
      if (prefs.flags?.narrate && prefs.flags?.coach !== false && prefs.flags?.feedback !== false)
        cue('recap')
    }
  }, [m?.result])
  if (!m && cfg.online) return <Online {...{ cfg, change, prefs, review, archive }} />
  const botMoves = m?.moves.filter((x) => x.lossCp !== undefined) ?? []
  return (
    <>
      <section className="left">
        {row(other(bottom), true)}
        <div className="boardBox">
          <LiveBoard
            key={m?.id ?? 'setup'}
            queue={active && !local && idx === n && turn !== user && !modal ? user : undefined}
            {...prefs}
            fen={tentative?.after ?? (m ? fenAt(m, idx) : current)}
            bottom={bottom}
            last={tentative?.lan ?? last?.uci}
            arrow={live ? tip?.better : undefined}
            bookMove={m && idx > 0 && idx <= bookLength(m)}
            move={
              canStart
                ? start
                : live && !attempt
                  ? coaching
                    ? (uci) => {
                        advise(undefined)
                        writeIdea('')
                        submit(false)
                        respond('')
                        propose(uci)
                      }
                    : commit
                  : undefined
            }
          />
          {m?.result && idx === n && (status === 'You won' || (local && status.endsWith('won'))) && (
            <Victory title={status} />
          )}
          {paused && m && !m.result && (
            <div className="paused">
              <button className="primary" disabled={busy} onClick={resume}>
                <Play size={17} fill="currentColor" />
                {busy ? 'Loading…' : 'Resume game'}
              </button>
            </div>
          )}
        </div>
        {row(bottom)}
      </section>
      {!m && local ? (
        <section className="panel lobby">
          <h2>New game</h2>
          <ModeTabs cfg={cfg} change={change} />
          <h2>Pass & Play</h2>
          <p>Two players, one board. Hand over the device after each turn.</p>
          <ClockSelect cfg={cfg} change={change} />
          <label className="switch">
            Flip after each turn
            <input
              type="checkbox"
              checked={!!cfg.autoFlip}
              onChange={(e) => change({ ...cfg, autoFlip: e.target.checked })}
            />
          </label>
          <button className="primary" onClick={() => start()}>
            Start game
          </button>
        </section>
      ) : !m ? (
        <Setup
          cfg={cfg}
          change={(c) => {
            change(c)
            setFlip(false)
            setError('')
          }}
          start={start}
          busy={busy}
          error={error}
        />
      ) : (
        <section className="panel playing">
          <div className="row between">
            <h2>{m.result ? 'Game over' : 'Practice game'}</h2>
            <span className="muted row">
              <Clock3 size={16} /> {clockName(config.time)}
            </span>
          </div>
          <div className="status">
            <div className="row between">
              <strong>{status}</strong>
              {m.result && <b>{m.result}</b>}
            </div>
            <span>
              {m.reason ?? ((new Chess(current).isCheck() ? 'Check · ' : '') + 'Move ' + (Math.floor(n/2)+1))}
            </span>
          </div>
          {evolve(m) && (
            <small>
              Bot Evolution · {m.config.style} {m.config.styleElo} → {evolve(m)!.styleElo} next game
            </small>
          )}
          {coaching && !m.result && idx === n && (
            <div className="liveTip" aria-live="polite">
              <strong>
                <GraduationCap size={17} aria-hidden /> {guides[mentor].name} · Inspired
              </strong>
              {attempt && config.challenge && !submitted ? (
                <form
                  className="ideaBox"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (idea.trim()) submit(true)
                  }}
                >
                  <label>
                    Why {tentative?.san}? What might your opponent do?
                    <textarea
                      maxLength={350}
                      value={idea}
                      placeholder="My plan is…"
                      onChange={(e) => writeIdea(e.target.value)}
                    />
                  </label>
                  <div className="row">
                    <button className="smallBtn" type="button" onClick={() => propose(undefined)}>
                      Try another move
                    </button>
                    <button className="smallBtn" disabled={!idea.trim()}>
                      Get feedback
                    </button>
                  </div>
                </form>
              ) : (
                <p>
                  {attempt
                    ? 'Checking your move…'
                    : (tip?.text ??
                      (turn !== user
                        ? 'Thinking about my reply…'
                        : n
                          ? mentor===0?['Check their last move. Which piece is under attack?', 'Look for checks and captures before picking a quiet move.', 'Which of your pieces is doing the least work?', 'Pick a move. Now find the strongest reply against it.'][Math.floor(n/2)%4]:guides[mentor].desc
                          : 'Welcome! Let’s play. I’ll pause if you miss a stronger move.'))}
                </p>
              )}
              {config.challenge && feedback && (
                <div className="ideaReport">
                  <q>{idea}</q>
                  <p>{feedback}</p>
                </div>
              )}
              {live && tip && (
                <div className="row">
                  {tip.better && (
                    <button className="smallBtn" onClick={() => commit(tip.better!)}>
                      Play {new Chess(current).move(tip.better).san}
                    </button>
                  )}
                  {tip.original && (
                    <button className="smallBtn" onClick={() => commit(tip.original!)}>
                      Keep my move
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
          {notice && !m.result && <small>{notice}</small>}
          {error && <p className="warn">{error}</p>}
          {idx < n && (
            <button className="link" onClick={() => seek(undefined)}>
              Latest position
            </button>
          )}
          {m.result &&
            prefs.flags?.feedback !== false &&
            prefs.flags?.coach !== false &&
            botMoves.length > 0 && (
              <div className="botSummary">
                {['Sharp', 'Slips'].map((label, i) => (
                  <div key={label}>
                    {label}{' '}
                    {botMoves
                      .filter((x) => (i ? x.lossCp! >= 50 : x.lossCp! <= 12))
                      .map((x) => (
                        <button
                          key={x.num}
                          title={x.lossCp + ' cp loss'}
                          onClick={() => seek(m.moves.indexOf(x) + 1)}
                        >
                          {x.num}. {x.san}
                        </button>
                      ))}
                  </div>
                ))}
                <small>Sharp ≤12 cp · Slips ≥50 cp · Quick search estimates</small>
              </div>
            )}
          {m.result && prefs.flags?.feedback !== false && prefs.flags?.coach !== false && (
            <small>
              {m.moves.filter((x) => x.color === user).length} moves played ·{' '}
              {m.moves.filter((x) => x.color === user && x.san.includes('x')).length} captures
              {prefs.flags?.skills !== false && (
                <>
                  {' '}
                  ·{' '}
                  {m.moves.some((x) => x.color === user && x.san.startsWith('O-O'))
                    ? 'Castled'
                    : 'No castling'}{' '}
                  · {m.moves.filter((x) => x.color === user && /[+#]/.test(x.san)).length} checks
                </>
              )}
            </small>
          )}
          <PanelInfo line={m} idx={idx} set={seek} />
          <Steps idx={idx} max={n} set={seek} />
          {m.result ? (
            <>
              <button aria-label="Review game" className="primary" disabled={!n} onClick={() => review(m)}>
                <ChartNoAxesCombined size={19} />
                Game Review
              </button>
              <div className="actions">
                <button onClick={() => start()}>Rematch</button>
                <button onClick={() => download(m)}>
                  <Download size={16} />
                  Export PGN
                </button>
                <button onClick={reset}>
                  <RefreshCcw size={16} />
                  New game
                </button>
              </div>
            </>
          ) : (
            <div className="actions">
              {n < 2 && <button onClick={reset}>Abort</button>}
              <button
                onClick={() => {
                  if (
                    (local || prefs.flags?.resign !== false) &&
                    !confirm(local ? 'Both players agree to a draw?' : 'Offer a draw?')
                  )
                    return
                  if (local || new Chess(current).isInsufficientMaterial() || n >= 80)
                    update({
                      match: { ...m, result: '1/2-1/2', reason: 'Draw agreed' },
                      times: available(),
                    })
                  else notify('Draw declined.')
                }}
              >
                Draw
              </button>
              <button
                onClick={takeback}
                disabled={n - prefix.moves.length < (!local && turn === user ? 2 : 1) || busy || !!attempt}
              >
                <Undo2 size={17} />
                Undo
              </button>
              <button disabled={busy} onClick={paused ? resume : pauseGame}>
                {paused ? <Play size={16} /> : <Pause size={16} />}
                {paused ? 'Resume' : 'Pause'}
              </button>
              <button
                onClick={() =>
                  n && prefs.flags?.resign === false
                    ? end(local ? turn : user, 'Resignation')
                    : dialog(n ? 'resign' : 'new')
                }
              >
                <Flag size={16} />
                {n ? 'Resign' : 'Cancel'}
              </button>
            </div>
          )}
          {modal && (
            <Modal
              title={modal === 'resign' ? 'Resign game?' : 'Cancel game?'}
              close={() => dialog(undefined)}
            >
              <p>
                {modal === 'resign'
                  ? 'Your opponent will win. You can review the moves afterward.'
                  : 'Return to opponent selection?'}
              </p>
              <div className="actions">
                <button onClick={() => dialog(undefined)}>Keep playing</button>
                <button
                  className="danger"
                  onClick={() => (modal === 'resign' ? end(local ? turn : user, 'Resignation') : reset())}
                >
                  {modal === 'resign' ? 'Resign' : 'Cancel game'}
                </button>
              </div>
            </Modal>
          )}
        </section>
      )}
    </>
  )
}
