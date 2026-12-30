import { Chess, type Square } from 'chess.js'
import { type Match, other } from './game'
import type { Grade } from './controls'
export const pieceNames = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' }
export type Issue = { square: string; piece: string; loss: number }
export function summary(game: Match, grades: (Grade | undefined)[]) {
  return game.moves.flatMap((m, i) => {
    const g = grades[i]
    if (!g || m.color !== game.side || !isIssue(g)) return []
    const b = new Chess(i ? game.moves[i - 1].fen : game.base)
    return [
      {
        square: m.uci.slice(2, 4),
        piece: pieceNames[b.get(m.uci.slice(0, 2) as Square)!.type],
        loss: g.loss,
      },
    ]
  })
}
export function vision(fen: string) {
  const b = new Chess(fen),
    pieces = b
      .board()
      .flat()
      .filter((p) => !!p)
  const findings: { label: string; detail: string; arrows: string[] }[] = []
  for (const p of pieces) {
    const s = p.square,
      enemy = other(p.color),
      hits = b.attackers(s, enemy),
      guards = b.attackers(s, p.color)
    const label = pieceNames[p.type] + ' on ' + s
    if (hits.length)
      findings.push({
        label: p.type === 'k' ? 'Check' : guards.length ? 'Threat' : 'Hanging',
        detail:
          label +
          ' attacked from ' +
          hits.join(', ') +
          (guards.length ? ' · defended by ' + guards.join(', ') : ''),
        arrows: hits.map((h) => h + s),
      })
    const targets = pieces.filter(
      (q) => q.color !== p.color && q.type !== 'p' && b.attackers(q.square, p.color).includes(s),
    )
    if (targets.length > 1)
      findings.push({
        label: 'Fork',
        detail: label + ' attacks ' + targets.map((q) => q.square).join(' and '),
        arrows: targets.map((q) => s + q.square),
      })
    const duties = pieces.filter(
      (q) =>
        q.color === p.color &&
        q.type !== 'k' &&
        b.isAttacked(q.square, enemy) &&
        b.attackers(q.square, p.color).join() === s,
    )
    if (duties.length > 1)
      findings.push({
        label: 'Possible overload',
        detail: label + ' alone guards ' + duties.map((q) => q.square).join(', '),
        arrows: duties.map((q) => s + q.square),
      })
    if (p.type === 'k') continue
    const king = pieces.find((q) => q.type === 'k' && q.color === p.color)!
    const copy = new Chess(fen)
    copy.remove(s)
    for (const x of copy.attackers(king.square, enemy))
      if (!b.isAttacked(king.square, enemy) || !b.attackers(king.square, enemy).includes(x))
        findings.push({
          label: 'Pin',
          detail: label + ' shields the king from ' + x,
          arrows: [x + s, s + king.square],
        })
  }
  return findings.sort((a, b) => Number(a.label === 'Threat') - Number(b.label === 'Threat'))
}
export type ReportRow = { accuracy: number; issues?: Issue[]; date: number }
export function week(rows: ReportRow[], now = Date.now()) {
  const span = 7 * 86400000
  const collect = (offset: number) => {
    const sample = rows.filter((r) => r.date > now - (offset + 1) * span && r.date <= now - offset * span)
    const issues = sample.flatMap((r) => r.issues ?? [])
    return {
      count: sample.length,
      mean: sample.length ? sample.reduce((sum, r) => sum + r.accuracy, 0) / sample.length : null,
      issues,
    }
  }
  return [collect(0), collect(1)]
}
export function isIssue(g:Grade) {return ['Inaccuracy','Mistake','Blunder'].includes(g.name)}
