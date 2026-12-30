import { roster, preset, switchMode } from './roster'
import { Chess } from 'chess.js'
import { explain } from './explain'
import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, LoaderCircle, RotateCcw, Lightbulb } from 'lucide-react'
import { type Candidate, suggestions } from './engine'
import {
  type Config,
  type Mode,
  type Style,
  type Line,
  type Ply,
  fenAt,
  colorName,
  names,
  modes,
  personalities,
} from './game'
import { RatingControl } from './controls'

type Choices = {
  fen: string
  history: string[]
  cfg: Config
  choose: (uci: string) => void
  selected?: string
  label: string
  inspect: (s?: string) => void
}
function Candidates({ fen, history, cfg, choose, selected, label, inspect }: Choices) {
  const [rows, setRows] = useState<Candidate[]>(),
    [failed, err] = useState(false)
  const [retry, refresh] = useState(0)
  useEffect(() => {
    const task = new AbortController()
    setRows(undefined)
    err(false)
    const timer = setTimeout(async () => {
      try {
        const moves = await suggestions(cfg, fen, history, task.signal)
        if (!task.signal.aborted) setRows(cfg.mode === 'rated' ? moves.slice(0, 1) : moves)
      } catch {
        if (!task.signal.aborted) err(true)
      }
    }, 140)
    return () => {
      clearTimeout(timer)
      task.abort()
    }
  }, [fen, history, cfg, retry])
  const side = colorName(new Chess(fen).turn())
  return (
    <div className="options">
      <div className="listHead">
        {side} <span>{label}</span>
      </div>
      {failed ? (
        <button onClick={() => refresh(retry + 1)}>Retry</button>
      ) : rows === undefined ? (
        <span className="loading">
          <LoaderCircle className="spin" size={16} />
          Analyzing…
        </span>
      ) : rows.length === 0 ? (
        <p>{new Chess(fen).isCheckmate() ? 'Checkmate' : 'Draw'}</p>
      ) : (
        rows.map((entry, i) => (
          <button
            key={entry.uci}
            onFocus={() => inspect(explain(fen, entry.uci))}
            onBlur={() => inspect()}
            onMouseEnter={() => inspect(explain(fen, entry.uci))}
            onMouseLeave={() => inspect()}
            onClick={() => {
              inspect()
              choose(entry.uci)
            }}
            aria-pressed={selected === entry.uci}
            title={side + ' ' + entry.san}
          >
            <span>{i + 1}</span>
            <strong>{entry.san}</strong>
            <small>{entry.detail}</small>
          </button>
        ))
      )}
    </div>
  )
}
type Props = {
  line: Line
  reference?: Ply
  at: number
  cfg: Config
  change: (cfg: Config) => void
  tries: Ply[]
  play: (step: number, uci: string) => void
  reset: (length: number) => void
}
export function Compare({ line, at, cfg, change, tries, play, reset, reference }: Props) {
  const recorded = reference ?? line.moves[at]
  const first = tries[0] ?? recorded
  const fen = fenAt(line, at)
  const prior = useMemo(
    () => [line.base, ...line.moves.slice(0, at).map((m) => m.fen)].slice(-8, -1),
    [line, at],
  )
  const priorTwo = useMemo(() => [...prior, fen], [prior, fen])
  const [preview, inspect] = useState<string>()
  const detail = useMemo(
    () => (tries[1] ? explain(first.fen, tries[1].uci) : explain(fen, first.uci)),
    [fen, first, tries],
  )
  useEffect(() => {
    inspect(undefined)
  }, [at, tries, cfg])
  return (
    <div className="comparison">
      <EnginePicker cfg={cfg} change={change} />
      <div className="compareTitle">
        {tries.length === 0 ? (
          <span>
            {reference
              ? 'Play as ' + colorName(recorded.color) + ' or select a reply.'
              : 'Try a move for ' + colorName(recorded.color) + ' or select a suggestion.'}
          </span>
        ) : (
          <span>
            {tries.map((m) => m.san).join('  →  ')} ·{' '}
            {tries.length === 2 || new Chess(first.fen).isGameOver()
              ? 'Variation'
              : colorName(new Chess(first.fen).turn()) + ' to move'}
          </span>
        )}
        {!!tries.length && (
          <button className="link" onClick={() => reset(0)}>
            <RotateCcw size={14} />
            Reset
          </button>
        )}
      </div>
      <div className="pair">
        <Candidates
          key={fen}
          fen={fen}
          label={'· Move ' + recorded.num}
          history={prior}
          cfg={cfg}
          inspect={inspect}
          choose={(m) => play(0, m)}
          selected={first.uci}
        />
        <Candidates
          key={first.fen}
          fen={first.fen}
          label={'after ' + first.san}
          history={priorTwo}
          cfg={cfg}
          inspect={inspect}
          choose={(m) => play(1, m)}
          selected={tries[1]?.uci}
        />
      </div>
      <div className="explanation" role="status">
        <Lightbulb size={17} />
        <span>{preview ?? detail}</span>
      </div>
    </div>
  )
}

export function EnginePicker({
  cfg,
  change,
  study = false,
}: Pick<Props, 'cfg' | 'change'> & { study?: boolean }) {
  const mode = cfg.mode
  const field =
    mode === 'style' || mode === 'rodent'
      ? 'styleElo'
      : mode === 'max' || mode === 'dragon'
        ? 'rated'
        : mode
  const [min, max] = {
    clubBot: [1500, 1800],
    dragon: [0, 0],
    rodent: [1320, 2800],
    max: [0, 0],
    maia: [800, 2600],
    rated: [1320, 3190],
    style: [800, 2600],
    coach: [1000, 2000],
  }[mode]
  return (
    <>
      <div className="compareSettings">
        <div className="selectBox">
          <select
            aria-label={study ? 'Study bot' : 'Review bot'}
            value={cfg.mode}
            onChange={(e) => {
              const id = e.target.value
              if (id.startsWith('fun:')) change(preset(cfg, id.slice(4) as Style))
              else change(switchMode(cfg, id as Mode))
            }}
          >
            {(study
              ? (['maia', 'coach', 'clubBot', 'style', 'rated', 'rodent', 'dragon', 'max'] as Mode[])
              : modes
            ).map((m) => (
              <option key={m} value={m}>
                {names[m]}
              </option>
            ))}
            <optgroup label="Featured bots">
              {roster.map(({ style: s, elo }) => (
                <option key={s} value={'fun:' + s}>
                  {s} · {elo}
                </option>
              ))}
            </optgroup>
          </select>
          <ChevronDown size={14} />
        </div>
        {mode !== 'max' && mode !== 'dragon' ? (
          <RatingControl
            value={cfg[field] ?? 1650}
            min={min}
            max={max}
            step={mode === 'rated' ? 10 : 50}
            label="Elo"
            set={(n) => change({ ...cfg, [field]: n })}
          />
        ) : (
          <span>{mode === 'max' ? 'Maximum strength' : 'Positional preset'}</span>
        )}
      </div>
      {mode==='maia'&&<div className="maiaSteps" role="group" aria-label="Maia 3 Elo presets">
        <button aria-label="Decrease Maia Elo by 50" disabled={cfg.maia<=min} onClick={()=>change({...cfg,maia:Math.max(min,cfg.maia-50)})}>−50</button>
        {[800,1200,1500,2000,2600].map(value=><button key={value} aria-pressed={cfg.maia===value} onClick={()=>change({...cfg,maia:value})}>{value}</button>)}
        <button aria-label="Increase Maia Elo by 50" disabled={cfg.maia>=max} onClick={()=>change({...cfg,maia:Math.min(max,cfg.maia+50)})}>+50</button>
      </div>}
      {mode === 'clubBot' && (
        <div className="selectBox">
          <select
            aria-label="Inconsistency"
            value={cfg.inconsistency ?? 'Human'}
            onChange={(e) => change({ ...cfg, inconsistency: e.target.value as Config['inconsistency'] })}
          >
            {['Steady', 'Human', 'Unpredictable'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <ChevronDown size={14} />
        </div>
      )}
      {(mode === 'style' || mode === 'rodent') && (
        <div className="selectBox">
          <select
            aria-label="Review personality"
            value={cfg.style}
            onChange={(e) => change({ ...cfg, style: e.target.value as Style })}
          >
            {personalities.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <ChevronDown size={14} />
        </div>
      )}
    </>
  )
}
