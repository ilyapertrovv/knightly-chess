import { opponent, read, save, type Config, type Line, type Match } from './game'
type Duel = { w: string; b: string; result: string }
const valid = (r?: string) => r === '1-0' || r === '0-1' || r === '1/2-1/2'
export function ledger() {
  const saved = read<Duel[] | null>('rankGames', null)
  if (saved) return saved
  return read<Line[]>('arenaRecent', [])
    .reverse()
    .flatMap((g) =>
      g.moves.length && valid(g.result) && g.players.b !== 'Past self' && g.players.w !== g.players.b
        ? [{ ...g.players, result: g.result! }]
        : [],
    )
}
export function logBattle(g: Line) {
  if (!valid(g.result) || !g.moves.length || g.players.w === g.players.b || g.players.b === 'Past self')
    return true
  return save('rankGames', [...ledger(), { ...g.players, result: g.result! }].slice(-5000))
}
export const fresh = (name: string) => ({
  name,
  power: 1500,
  w: 0,
  d: 0,
  l: 0,
  white: 0,
  black: 0,
  whitePts: 0,
  blackPts: 0,
  form: '',
})
export function count(row: ReturnType<typeof fresh>, white: boolean, result: string) {
  const point = result === '1/2-1/2' ? 0.5 : Number(result === (white ? '1-0' : '0-1'))
  row[point === 1 ? 'w' : point === 0 ? 'l' : 'd']++
  row[white ? 'white' : 'black']++
  row[white ? 'whitePts' : 'blackPts'] += point
  row.form = (row.form + 'LDW'[2 * point]).slice(-5)
  return point
}
export function powers(games: Duel[]) {
  const rows = new Map<string, ReturnType<typeof fresh>>()
  for (const g of games) {
    if (!valid(g.result) || g.w === g.b) continue
    const w = rows.get(g.w) ?? fresh(g.w),
      b = rows.get(g.b) ?? fresh(g.b)
    const point = count(w, true, g.result)
    count(b, false, g.result)
    const delta = 32 * (point - 1 / (1 + 10 ** ((b.power - w.power) / 400)))
    w.power += delta
    b.power -= delta
    rows.set(g.w, w)
    rows.set(g.b, b)
  }
  return [...rows.values()].sort((a, b) => b.power - a.power || b.w - a.w)
}
type RivalGame = Pick<Match, 'id' | 'side' | 'config' | 'result'>
export function rivalGames(past: Match[]) {
  const saved = read<RivalGame[]>('rivalGames', [])
  const ids = new Set(saved.map((g) => g.id))
  return [
    ...saved,
    ...past
      .filter(
        (g) => !ids.has(g.id) && g.moves.length && valid(g.result) && !g.config.local && !g.config.online,
      )
      .map(({ id, side, config, result }) => ({
        id,
        side,
        config: { ...config, opening: undefined },
        result,
      })),
  ]
    .sort((a, b) => b.id - a.id)
    .slice(0, 2000)
}
export const rivalName = (cfg: Config) => (cfg.mode === 'rodent' ? 'Rodent · ' + cfg.style : opponent(cfg))
export function rivals(games: RivalGame[]) {
  const rows = new Map<string, ReturnType<typeof fresh> & { game: RivalGame }>()
  for (const g of [...games].reverse()) {
    const c = g.config
    const name = rivalName(c)
    const row = rows.get(name) ?? { ...fresh(name), game: g }
    count(row, g.side === 'w', g.result!)
    row.game = g
    rows.set(name, row)
  }
  return [...rows.values()].sort((a, b) => b.game.id - a.game.id)
}
