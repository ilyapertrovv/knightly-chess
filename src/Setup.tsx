import { roster, preset, switchMode } from './roster'
import { OpeningChoice } from './OpeningChoice'
import { guides } from './Guides'
import { ModeTabs } from './MatchTools'

import { useState } from 'react'
import { LoaderCircle, Clock3, Check, ChevronDown, Play, CircleHelp } from 'lucide-react'
import { SideIcon } from './Pieces'
import { logos, Modal, RatingControl } from './controls'
import { clocks, clockName, modes, names, personalities, type Config, type Style } from './game'
const sub = {
  clubBot: 'Variable club strength',
  dragon: 'Positional planning',
  rodent: '24 engine styles',
  max: 'Maximum strength',
  maia: 'Human-like play',
  style: '24 personalities',
  rated: 'Adjustable strength',
  coach: 'Levy, Hikaru or Magnus · Live tips',
}
export function Setup({
  cfg,
  change,
  start,
  busy,
  error,
}: {
  cfg: Config
  change: (cfg: Config) => void
  start: () => void
  busy: boolean
  error: string
}) {
  const [modal, open] = useState<'help' | 'clock'>()
  const mode = cfg.mode
  const numbers = {
    clubBot: String(cfg.clubBot),
    dragon: 'Positional',
    rodent: '1320–2800',
    max: 'Max',
    maia: '800–2600',
    style: '800–2600',
    rated: String(cfg.rated),
    coach: '1000–2000',
  }
  const field =
    mode === 'style' || mode === 'rodent'
      ? 'styleElo'
      : mode === 'max' || mode === 'dragon'
        ? 'rated'
        : mode
  const range = {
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
    <section className={'panel setup ' + (mode !== 'max' && mode !== 'dragon' ? 'custom' : '')}>
      <div className="row between heading">
        <h2>New game</h2>
        <button
          className="icon guide"
          onClick={() => open('help')}
          title="About opponents"
          aria-label="About opponents"
        >
          <CircleHelp size={20} />
        </button>
      </div>
      <div className="setupForm" inert={busy}>
        <ModeTabs cfg={cfg} change={change} />
        <div className="botShelf">
          <select
            aria-label="Bot collection"
            value={mode === 'style' ? cfg.style : ''}
            onChange={(e) => change(preset(cfg, e.target.value as Style))}
          >
            <option disabled value="">
              24 bots · 800–2600
            </option>
            {roster.map(({ style, elo }) => (
              <option key={style} value={style}>
                {style} · {mode === 'style' && style === cfg.style ? cfg.styleElo : elo}
              </option>
            ))}
          </select>
          <label title="After each game your bot gains 100 Elo if you win or drops 50 if you lose.">
            <input
              type="checkbox"
              checked={mode === 'style' && !!cfg.evolve}
              onChange={(e) => change({ ...switchMode(cfg, 'style'), evolve: e.target.checked })}
            />{' '}
            Bot Evolution
          </label>
        </div>
        {mode === 'style' && cfg.evolve && (
          <small>Next game · +100 if you win, −50 if you lose. Draws keep the same level.</small>
        )}
        <div className="setupRow">
          <h3>Choose opponent</h3>
          <div className="cards">
            {modes.map((id) => {
              const Icon = logos[id]
              return (
                <button
                  className={'card ' + id}
                  aria-pressed={mode === id}
                  key={id}
                  onClick={() => change(switchMode(cfg, id))}
                >
                  <span className="engineIcon" aria-hidden>
                    <Icon size={19} strokeWidth={1.75} />
                  </span>
                  <span className="rating">
                    {numbers[id]}
                    {id !== 'max' && id !== 'dragon' && <small>Elo</small>}
                  </span>
                  <span className="cardText">
                    <strong>
                      {names[id]}
                      {id === mode && (
                        <span className="picked">
                          <Check size={11} strokeWidth={3.6} />
                        </span>
                      )}
                    </strong>
                    <span>{sub[id]}</span>
                  </span>
                </button>
              )
            })}
          </div>
          {mode !== 'max' && mode !== 'dragon' && (
            <div className="configRate">
              {(mode === 'style' || mode === 'rodent') && (
                <div className="selectBox compact">
                  <select
                    aria-label="Personality"
                    value={cfg.style}
                    onChange={(e) => change({ ...cfg, style: e.target.value as Style })}
                  >
                    {personalities.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <ChevronDown size={15} />
                </div>
              )}
              {mode === 'maia' && (
                <button className="club" onClick={() => change({ ...cfg, maia: 1650 })}>
                  Club · 1650
                </button>
              )}
              <RatingControl
                min={range[0]}
                max={range[1]}
                value={cfg[field] ?? 1650}
                set={(v) => change({ ...cfg, [field]: v })}
                step={mode === 'rated' ? 10 : 50}
                label={mode === 'style' || mode === 'rodent' ? 'Elo' : 'Target Elo'}
              />
            </div>
          )}
        </div>
        {mode === 'coach' && (
          <div className="coachPick">
            <div className="segmented">
              {guides.map((g, i) => (
                <button
                  key={g.name}
                  className={(cfg.mentor ?? 0) === i ? 'active' : ''}
                  onClick={() => change({ ...cfg, mentor: i })}
                >
                  {g.name}
                </button>
              ))}
            </div>
            <label className="ideaSwitch">
              <input
                type="checkbox"
                checked={!!cfg.challenge}
                onChange={(e) =>
                  change({ ...cfg, challenge: e.target.checked, ...(e.target.checked ? { time: 10 } : {}) })
                }
              />{' '}
              Coach challenge · Explain before feedback
            </label>
            <p>
              Inspired coaching · {guides[cfg.mentor ?? 0].style}. Pick your color. I’ll help you correct
              mistakes as we play.
            </p>
          </div>
        )}
        {mode === 'clubBot' && (
          <div className="row between clubSettings">
            <label>
              Inconsistency{' '}
              <select
                value={cfg.inconsistency ?? 'Human'}
                onChange={(e) =>
                  change({ ...cfg, inconsistency: e.target.value as Config['inconsistency'] })
                }
              >
                {['Steady', 'Human', 'Unpredictable'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!cfg.instant}
                onChange={(e) => change({ ...cfg, instant: e.target.checked })}
              />{' '}
              Instant
            </label>
          </div>
        )}
        {cfg.startFen ? (
          <button className="smallBtn" onClick={() => change({ ...cfg, startFen: undefined })}>
            Custom position · Reset to standard
          </button>
        ) : (
          <OpeningChoice value={cfg.opening ?? ''} onChange={(opening) => change({ ...cfg, opening })} />
        )}
        <div className="setupRow">
          <h3>Time control</h3>
          <button className="timeChoice" onClick={() => open('clock')}>
            <Clock3 size={19} />
            {clockName(cfg.time)}
            <span className="timeKind">{clocks[cfg.time].kind}</span>
            <ChevronDown size={18} />
          </button>
        </div>
        <div className="setupRow">
          <h3>Play as</h3>
          <div className="sideOptions">
            {(['w', 'random', 'b'] as const).map((s, i) => (
              <button key={s} aria-pressed={s === cfg.side} onClick={() => change({ ...cfg, side: s })}>
                <SideIcon side={s} />
                {['White', 'Random', 'Black'][i]}
              </button>
            ))}
          </div>
        </div>
        {error && (
          <div className="warn" role="alert">
            {error}
          </div>
        )}
        <button className="primary" onClick={() => start()}>
          {busy ? (
            <>
              <LoaderCircle className="spin" size={19} />
              Loading {names[mode]}…
            </>
          ) : (
            <>
              <Play size={18} fill="currentColor" />
              Start game
            </>
          )}
        </button>
      </div>
      {modal === 'clock' && (
        <Modal title="Time control" close={() => open(undefined)}>
          <div className="clockGrid">
            {clocks.slice(0, 11).map((c, i) => (
              <button
                key={i}
                aria-pressed={i === cfg.time}
                onClick={() => {
                  change({ ...cfg, time: i })
                  open(undefined)
                }}
              >
                {clockName(i)}
                <small>{c.kind}</small>
              </button>
            ))}
          </div>
          <p>Extra seconds are added after each move.</p>
        </Modal>
      )}
      {modal === 'help' && (
        <Modal title="Choose your opponent" close={() => open(undefined)}>
          <p>
            <b>Stockfish 19</b> runs the full engine at maximum skill on one thread, with up to 2.6 seconds
            of search per move. Its first load is about 99 MB.
          </p>
          <p>
            <b>Maia 3</b> predicts how people play from the game history and your chosen rating.
          </p>
          <p>
            <b>Dragon style</b> favors positional moves among strong Stockfish lines. <b>Rodent style</b>{' '}
            mixes a rating-limited engine pick with 24 playing styles. These are Stockfish-based presets
            inspired by Komodo Dragon 3.3 and Rodent IV.
          </p>
          <p>
            <b>Personality</b> adjusts Maia’s choices to favor one of 24 playing styles.
          </p>
          <p>
            <b>Stockfish Elo</b> uses the built-in strength limit of Stockfish 19 Lite. Its default target
            is 2000 Elo.
          </p>
          <p>
            <b>Human Coach</b> plays from Maia’s five most likely moves. Review the alternatives after the
            game.
          </p>
          <p>
            <b>1500–1800 Human</b> blends Maia predictions with occasional focused Stockfish moves. In Play,
            the target varies by up to 50 points per game within the club range. Instant skips the thinking
            delay. Review estimates can change with search depth.
          </p>
          <p>Ratings are approximate practice targets. Games and analysis run locally on your device.</p>
        </Modal>
      )}
    </section>
  )
}
