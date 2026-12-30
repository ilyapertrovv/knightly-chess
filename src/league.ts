import { Chess } from 'chess.js'
import { type Line, type Config, empty, plyOf, opponent, rating } from './game'
export type Seat = { cfg: Config; best: boolean }
export type Pair = { w: number; b: number }
export type Played = Pair & { line: Line; reason: string }
export function fixtures(size: number, cycles: number): Pair[] {
  const games: Pair[] = []
  for (let round = 0; round < cycles; round++)
    for (let w = 0; w < size; w++) for (let b = w + 1; b < size; b++) games.push({ w, b }, { w: b, b: w })
  return games
}
export function title({ cfg, best }: Seat) {
  return (
    (cfg.mode === 'rodent' ? 'Rodent ' + cfg.style : opponent(cfg)) +
    ' · ' +
    rating(cfg) +
    (best ? ' · Best' : '')
  )
}
export function seed(pgn: string): Line {
  const b = new Chess()
  if (pgn) b.loadPgn(pgn)
  return { ...empty(), moves: b.history({ verbose: true }).map((m) => plyOf(m)) }
}
export function table(players: Seat[], games: Played[]) {
  return players
    .map((seat, id) => {
      let win = 0,
        loss = 0,
        draw = 0,
        white = 0,
        black = 0
      for (const { w, b, line } of games) {
        if (id !== w && id !== b) continue
        if (line.result === '1/2-1/2') draw++
        else if (line.result === (w === id ? '1-0' : '0-1')) {
          win++
          if (w === id) white++
          else black++
        } else loss++
      }
      return { id, name: title(seat), win, loss, draw, white, black, points: win + draw / 2 }
    })
    .sort((a, b) => b.points - a.points || b.win - a.win || a.id - b.id)
}

export const remainingDelay = (seconds: number, elapsedMs: number) =>
  Math.max(0, seconds * 1000 - elapsedMs)

// Circle pairing gives each player one game per round.
export function schedule(size: number) {
  const ring = Array.from({ length: size }, (_, i) => i),
    games: Pair[] = []
  for (let round = 0; round < size - 1; round++) {
    for (let i = 0; i < size / 2; i++) {
      const a = ring[i],
        b = ring[size - 1 - i]
      games.push((i === 0 ? round : i) % 2 ? { w: b, b: a } : { w: a, b: b })
    }
    ring.splice(1, 0, ring.pop()!)
  }
  return games
}
