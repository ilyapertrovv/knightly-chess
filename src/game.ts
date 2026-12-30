import { openingFor } from './openings'
import { Chess, DEFAULT_POSITION, Move, type Color } from 'chess.js'

export const personalities = [
  'Attacker',
  'Defender',
  'Positional',
  'Tactician',
  'Gambiteer',
  'Endgame specialist',
  'Hypermodern',
  'Dynamic',
  'Blitz Fox',
  'Knight Owl',
  'Fortress',
  'Pawn Storm',
  'Scout',
  'Magpie',
  'Bishop Bee',
  'Edge Runner',
  'Royal Guard',
  'Rook Pilot',
  'Counterpunch',
  'Space Invader',
  'Silk',
  'Viper',
  'Ironclad',
  'Phoenix',
] as const
export type Style = (typeof personalities)[number]
export type Mode = 'clubBot' | 'max' | 'maia' | 'style' | 'rated' | 'coach' | 'dragon' | 'rodent'
export const modes: Mode[] = ['max', 'maia', 'style', 'rated', 'dragon', 'rodent', 'coach', 'clubBot']
export const names = {
  clubBot: '1500–1800 Human',
  dragon: 'Dragon style',
  rodent: 'Rodent style',
  max: 'Stockfish 19',
  maia: 'Maia 3',
  style: 'Personality',
  rated: 'Stockfish Elo',
  coach: 'Human Coach',
}
export const clocks = [
  { min: 1, inc: 0, kind: 'Bullet' },
  { min: 2, inc: 1, kind: 'Bullet' },
  { min: 3, inc: 0, kind: 'Blitz' },
  { min: 3, inc: 2, kind: 'Blitz' },
  { min: 5, inc: 0, kind: 'Blitz' },
  { min: 5, inc: 3, kind: 'Blitz' },
  { min: 10, inc: 0, kind: 'Rapid' },
  { min: 10, inc: 5, kind: 'Rapid' },
  { min: 15, inc: 10, kind: 'Rapid' },
  { min: 30, inc: 0, kind: 'Classical' },
  { min: 0, inc: 0, kind: 'Practice' },
  { min: 1440, inc: 0, kind: 'Daily' },
]
export const clockName = (i: number) =>
  i === 11
    ? '1 day per move'
    : clocks[i].min === 0
      ? 'Unlimited'
      : clocks[i].min + ' min' + (clocks[i].inc ? ' + ' + clocks[i].inc + ' sec' : '')
export const displayTime = (ms: number) =>
  [Math.floor(Math.max(0, Math.ceil(ms / 1000)) / 60), Math.max(0, Math.ceil(ms / 1000)) % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
export type Config = {
  startFen?: string
  simulatorSpeed?: "quick" | "mix"
  evolve?: boolean
  challenge?: boolean
  opening?: string
  mentor?: number
  clubBot: number
  inconsistency?: 'Steady' | 'Human' | 'Unpredictable'
  instant?: boolean
  local?: boolean
  autoFlip?: boolean
  online?: boolean
  mode: Mode
  side: Color | 'random'
  time: number
  style: Style
  maia: number
  rated: number
  coach: number
  styleElo: number
}
export const defaults: Config = {
  clubBot: 1650,
  mode: 'max',
  time: 6,
  side: 'w',
  style: 'Attacker',
  maia: 1500,
  rated: 2000,
  coach: 1500,
  styleElo: 1800,
}
export const rating = (c: Config) =>
  c.mode === 'dragon'
    ? 'POS'
    : c.mode === 'rodent'
      ? c.styleElo
      : c.mode === 'max'
        ? 'MAX'
        : c.mode === 'style'
          ? c.styleElo
          : c[c.mode]
export const opponent = (c: Config) => (c.mode === 'style' ? c.style : names[c.mode])
export const colorName = (side: Color) => (side === 'w' ? 'White' : 'Black')
export const other = (side: Color) => (side === 'w' ? 'b' : 'w')
export type Times = { w: number; b: number }
export type Ply = {
  ms?: number
  lossCp?: number
  fen: string
  uci: string
  san: string
  color: Color
  num: number
  remaining?: Times
}
export type Line = { base: string; moves: Ply[]; players: { w: string; b: string }; result?: string }
export type Match = Line & { config: Config; side: Color; id: number; reason?: string; ratingChange?:{after:number;delta:number;counted:boolean} }
export const empty = (): Line => ({
  base: DEFAULT_POSITION,
  moves: [],
  players: { w: 'White', b: 'Black' },
})
export const fenAt = (line: Line, idx = line.moves.length) =>
  idx === 0 ? line.base : line.moves[idx - 1].fen
export const startTimes = (cfg: Config) => ({
  w: clocks[cfg.time].min * 60000,
  b: clocks[cfg.time].min * 60000,
})
export const plyOf = (m: Move, remaining?: Times): Ply => ({
  fen: m.after,
  uci: m.lan,
  san: m.san,
  color: m.color,
  num: Number(m.before.split(' ')[5]),
  remaining,
})
export function toChess(line: Line) {
  const board = new Chess(line.base)
  for (const move of line.moves) board.move(move.uci)
  return board
}
export function newMatch(config: Config, username: string): Match {
  if (config.mode === 'clubBot')
    config = {
      ...config,
      clubBot: Math.max(
        1500,
        Math.min(1800, (config.clubBot ?? 1650) + Math.round(Math.random() * 100 - 50)),
      ),
    }
  if (config.local)
    return {
      ...empty(),
      config,
      side: 'w',
      id: Date.now(),
      players: { w: username === 'You' ? 'White' : username, b: 'Black' },
    }
  const side = config.side === 'random' ? (Math.random() < 0.5 ? 'b' : 'w') : config.side
  const engine = opponent(config) + ' (' + rating(config) + ')'
  return {
    ...empty(),
    base: config.startFen || DEFAULT_POSITION,
    config,
    side,
    id: Date.now(),
    players: side === 'w' ? { w: username, b: engine } : { w: engine, b: username },
  }
}
export function outcome(game: Chess) {
  if (game.isCheckmate()) return { result: game.turn() === 'w' ? '0-1' : '1-0', reason: 'Checkmate' }
  const reason = game.isStalemate()
    ? 'Stalemate'
    : game.isThreefoldRepetition()
      ? 'Threefold repetition'
      : game.isInsufficientMaterial()
        ? 'Insufficient material'
        : game.isDrawByFiftyMoves()
          ? '50-move rule'
          : ''
  if (reason) return { result: '1/2-1/2', reason }
}
export function validated(fen: string) {
  const board = new Chess(fen)
  const king = board.findPiece({ color: other(board.turn()), type: 'k' })[0]
  if (board.isAttacked(king, board.turn())) throw new Error('The side that just moved is in check.')
  return board
}
export function parseGame(text: string, ongoing = false): Line {
  const s = text.trim()
  if (!s || s.length > 160000) throw Error('Paste one finished PGN game.')

  const game = new Chess()
  game.loadPgn(s)
  const headers = game.getHeaders(),
    history = game.history({ verbose: true }),
    moves = history.map((m) => plyOf(m))
  if (!moves.length) throw Error('No moves found. Import a finished PGN game.')
  const result = outcome(game)?.result ?? headers.Result
  if (!(ongoing && result === '*') && !['1-0', '0-1', '1/2-1/2'].includes(result))
    throw Error('Review requires a finished game with a PGN result.')
  const base = history[0].before
  validated(base)
  if (moves.some((m) => m.san === '--')) throw Error('Remove null moves before importing.')
  const player = (name: string, fallback: string) => (name && name !== '?' ? name.slice(0, 40) : fallback)
  return {
    base,
    moves,
    players: { w: player(headers.White, 'White'), b: player(headers.Black, 'Black') },
    result,
  }
}
export function pgn(line: Line) {
  const board = toChess(line)
  const clean = (name: string) => name.replace(/["\\\r\n]/g, '')
  board.setHeader('White', clean(line.players.w))
  board.setHeader('Black', clean(line.players.b))
  board.setHeader('Event', 'Knightly practice')
  const recognized = openingFor(line.moves)
  if (recognized) {
    board.setHeader('ECO', recognized.eco)
    board.setHeader('Opening', clean(recognized.name))
  }
  board.setHeader('Result', outcome(board)?.result ?? line.result ?? '*')
  return board.pgn()
}
export function download(line: Line) {
  const url = URL.createObjectURL(new Blob([pgn(line)], { type: 'application/x-chess-pgn' }))
  const a = document.createElement('a')
  a.download = 'knightly-game.pgn'
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
let profile = ''
export function getProfile() {
  return profile
}
export function setProfile(id?: string) {
  profile = id ? 'account-' + id + '-' : ''
}
function storageKey(key: string) {
  return (
    'knightly-' +
    (key === 'google-client' || ['sound', 'volume', 'onboarded'].includes(key) ? '' : profile) +
    key
  )
}
export function read<T>(key: string, init: T): T {
  try {
    return JSON.parse(localStorage.getItem(storageKey(key)) ?? 'null') ?? init
  } catch {
    return init
  }
}
export function save(key: string, value: unknown) {
  try {
    const encoded = JSON.stringify(value)
    if (localStorage.getItem(storageKey(key)) === encoded) return true
    localStorage.setItem(storageKey(key), encoded)
    if (profile) window.dispatchEvent(new CustomEvent('progressSaved', { detail: key }))
    return true
  } catch {
    return false
  }
}
