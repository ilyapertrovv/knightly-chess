import { Chess } from 'chess.js'
import { suggestions, type Candidate, type Eval } from './engine'
import { fenAt, plyOf, type Line, type Config, opponent, rating } from './game'

export function botLabel(cfg: Config) {
  if (cfg.mode === 'max') return 'Stockfish Max'
  if (cfg.mode === 'clubBot') return 'Human · ' + cfg.clubBot
  if (cfg.mode === 'dragon') return 'Dragon'
  if (cfg.mode === 'rodent') return cfg.style + ' · ' + cfg.styleElo
  return opponent(cfg) + ' · ' + rating(cfg)
}
export function positionFor(line: Line, ply: number) {
  const prior: string[] = []
  for (let i = Math.max(0, ply - 7); i < ply; i++) prior.push(fenAt(line, i))
  return { fen: fenAt(line, ply), prior }
}
export async function botPicks(cfg: Config, fen: string, prior: string[], signal: AbortSignal) {
  const picks = await suggestions(cfg, fen, prior, signal)
  // Only the UCI bestmove is selected with UCI_LimitStrength. The MultiPV
  // alternatives from that search are unrestricted and must not be advertised.
  return picks.slice(0, cfg.mode === 'rated' ? 1 : 3)
}
export function enginePick(fen: string, ev?: Eval): Candidate[] {
  const uci = ev?.pv[0]
  if (!uci) return []
  const m = new Chess(fen).move(uci)
  return [{ uci, san: m.san, detail: '' }]
}
export async function botLine(
  cfg: Record<'w' | 'b', Config>,
  fen: string,
  prior: string[],
  uci: string,
  signal: AbortSignal,
) {
  const board = new Chess(fen)
  const moves = [plyOf(board.move(uci))]
  const history = [...prior, fen]
  while (!signal.aborted && !board.isGameOver() && moves.length < 4) {
    const next = await botPicks(cfg[board.turn()], board.fen(), history.slice(-7), signal)
    if (signal.aborted || !next.length) break
    history.push(board.fen())
    moves.push(plyOf(board.move(next[0].uci)))
  }
  return moves
}
