import {orderedHome,homeActions} from './ActivityCenter'

import { Skyline } from './Skyline'
import { Puzzle, ScanLine, BookOpen } from 'lucide-react'
import { Flair } from './Flair'
import { useState, useEffect } from 'react'
import { read } from './game'
import { Badge, Jewel } from './Plans'
import { DEFAULT_POSITION } from 'chess.js'
import {
  Trophy,
  Bot,
  Globe,
  GraduationCap,
  Users,
  ChevronRight,
  History,
  ChartColumn,
  Play,
} from 'lucide-react'
import { Board } from './Board'
import { PlayerStrip, type Prefs } from './players'
import { type Tab } from './Hub'
import { fenAt, type Match } from './game'
export type Action =
  | Tab
  | 'Coach Debate'
  | 'Opening Novelty Detector'
  | 'Play Online'
  | 'Play Bots'
  | 'Coach Mode'
  | 'Pass & Play'
  | 'Membership'
  | 'Settings'
export const groups = {
  Play: ['Play Online','Play Bots', 'Coach Mode', 'Pass & Play','Play Against Yourself','Position Simulator','Arena', 'Stats', 'History'],
  Analyze: ['Analysis', 'Study', 'Custom Starting Positions','Analysis Room','Opening Coach'],
  Puzzles: [
    'Puzzle Rush',
    'Train',
    'Defense',
    'Patterns',
    'Find the Punishment',
    'Invisible Threats',
    'Trade or Keep',
  ],
  Learn: [
    'Learn',
    'Coach Mode',
    'Openings',
    'Endgame Laboratory',
    'Grandmaster Challenge',
    'Bot Blind Test',
    'Arena',
  ],
  Profile: ['Monthly Recap','Appearance','Stats', 'Settings', 'Membership'],
} satisfies Record<string, Action[]>
export const label = (t: Action) =>
  t === 'History'
    ? 'Game History'
    : t === 'Analysis'
      ? 'Game Review'
      : t === 'Train'
        ? 'Daily Puzzle'
        : t === 'Learn'
          ? 'All lessons'
          : t
export function Lobby({ prefs, game, go }: { prefs: Prefs; game?: Match; go: (t: Action) => void }) {
  const [title, select] = useState(() => read('titles', ''))
  useEffect(() => {
    const update = () => select(read('titles', ''))
    window.addEventListener('titleChange', update)
    return () => window.removeEventListener('titleChange', update)
  }, [])
  const side = game?.side ?? 'w',
    top = side === 'w' ? 'b' : 'w'
  return (
    <>
      <section className="left">
        <PlayerStrip color={top} name={game?.players[top] ?? 'Opponent'} review>
          <span />
        </PlayerStrip>
        <div className="boardBox">
          <Board {...prefs} bottom={side} fen={game ? fenAt(game) : DEFAULT_POSITION} />
        </div>
        <PlayerStrip
          badge={
            <>
              {prefs.flair && <Flair symbol={prefs.symbol} />}
              {prefs.flags?.badges !== false && <Badge tier={prefs.tier} />}
            </>
          }
          color={side}
          name={game?.players[side] ?? prefs.name}
          extra={title || undefined}
          avatar={prefs.avatar}
        >
          <span />
        </PlayerStrip>
      </section>
      <section className="panel homeChoices">
        <div className="playBanner">
          <Skyline />
          <div>
            <h1>Play chess</h1>
            {game ? <p>Game in progress</p> : <button className="simEntry" onClick={()=>go('Position Simulator')}>Position Simulator</button>}
          </div>
        </div>
        <div className="playGrid">
          {game ? (
            <button className="choice" onClick={() => go('Play')}>
              <Play />
              <span>
                <b>Resume game</b>
                <small>
                  {game.players.w} vs {game.players.b}
                </small>
              </span>
              <ChevronRight />
            </button>
          ) : (
            orderedHome(prefs.homeOrder).map(t => {
              const i=homeActions.indexOf(t)
              const Icon = [Globe, Bot, GraduationCap, Users][i]
              return (
                <button className={t==='Play Online'?'choice onlineChoice':'choice'} key={t} onClick={() => go(t)}>
                  <Icon />
                  <span>
                    <b>{t}</b>
                    <small>
                      {
                        [
                          'Find a match or invite a friend',
                          'Choose an opponent and rating',
                          'Get feedback as you play',
                          'Two players, one board',
                        ][i]
                      }
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              )
            })
          )}
        </div>
        <div className="quickStudy">
          {prefs.flags?.daily !== false && (
            <button onClick={() => go('Train')}>
              <Puzzle />
              Daily Puzzle
            </button>
          )}
          <button onClick={() => go('Study')}>
            <BookOpen />
            Study
          </button>
          <button onClick={() => go('Analysis')}>
            <ScanLine />
            Game Review
          </button>
        </div>
        <div className="homeLinks">
          <button onClick={() => go('History')}>
            <History size={17} /> Game History
          </button>
          <button onClick={() => window.dispatchEvent(new Event('openClub'))}>
            <Trophy size={17} /> Club
          </button>
          <button onClick={() => go('Stats')}>
            <ChartColumn size={17} /> Stats
          </button>
        </div>
        {prefs.flags?.featured && (
          <div className="homeLinks">
            {prefs.flags?.featured && <button onClick={() => go('Arena')}>Watch Arena</button>}

          </div>
        )}
      </section>
    </>
  )
}
