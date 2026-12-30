import { personalities, type Config, type Style, type Match } from './game'
export const roster = personalities
  .map((style, i) => ({
    style,
    elo: [
      1650, 1450, 2000, 1750, 1350, 2350, 2050, 1850, 1500, 1800, 2100, 1650, 800, 900, 1000, 1100, 1200,
      1300, 1550, 1700, 1900, 2150, 2400, 2600,
    ][i],
  }))
  .sort((a, b) => a.elo - b.elo)
export function preset(cfg: Config, style: Style): Config {
  return {
    ...cfg,
    mode: 'style',
    style,
    styleElo: roster.find((p) => p.style === style)!.elo,
    evolve: false,
  }
}
export function switchMode(cfg: Config, mode: Config['mode']): Config {
  return {
    ...cfg,
    mode,
    styleElo: mode === 'rodent' ? Math.max(1320, cfg.styleElo) : Math.min(2600, cfg.styleElo),
  }
}
export function evolve(m: Match) {
  const c = m.config
  if (!m.result || !c.evolve || c.local || c.online || c.mode !== 'style' || !m.moves.length) return
  const win = m.result === (m.side === 'w' ? '1-0' : '0-1')
  return {
    ...c,
    styleElo: Math.min(2600, Math.max(800, c.styleElo + (m.result === '1/2-1/2' ? 0 : win ? 100 : -50))),
  }
}
