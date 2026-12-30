import { Chess, SQUARES, type Square, type PieceSymbol } from 'chess.js'

const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 }
const center: Square[] = ['e4', 'd4', 'e5', 'd5']
type Target = { square: Square; piece: PieceSymbol; value: number; byMover: boolean }
const describe = (t: Target) => 'the ' + names[t.piece] + ' on ' + t.square

// Describe observable changes in the position, independent of the bot's probability or evaluation.
export function explain(fen: string, uci: string): string {
  const before = new Chess(fen),
    after = new Chess(fen)
  const move = after.move(uci)
  const { color: us, to, from, piece, san } = move
  const them = after.turn()
  const name = names[piece]
  const direct = (s: Square) => after.attackers(s, us).includes(to)
  const attacks: Target[] = [],
    defenses: Target[] = []
  for (const square of SQUARES) {
    const item = after.get(square)
    if (!item || square === to) continue
    const old = before.attackers(square, us)
    const added = after
      .attackers(square, us)
      .filter((s) => !old.includes(s) && !(s === to && old.includes(from)))
    if (!added.length) continue
    const target = { square, piece: item.type, value: values[item.type], byMover: added.includes(to) }
    if (item.color === them) attacks.push(target)
    else if (item.type !== 'k') {
      if (after.isAttacked(square, them)) target.value += 12
      defenses.push(target)
    }
  }
  attacks.sort((a, b) => b.value - a.value)
  defenses.sort((a, b) => b.value - a.value)
  const ideas: string[] = []
  const result = () => san + ' ' + ideas.slice(0, 2).join(' and ') + '.'
  if (after.isCheckmate()) return san + ' is checkmate. The king has no legal escape.'
  if (after.isStalemate())
    return san + ' causes stalemate. The opponent has no legal move and is not in check.'
  if (after.isInsufficientMaterial()) return san + ' leaves too little material to force checkmate.'
  if (after.isDrawByFiftyMoves()) return san + ' reaches the 50-move draw threshold.'
  const check = after.isCheck(),
    fork = attacks.filter((t) => t.byMover && (t.value >= 3 || !after.isAttacked(t.square, them)))
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    const short = move.isKingsideCastle()
    ideas.push(
      'castles ' + (short ? 'kingside' : 'queenside'),
      'brings the rook to ' + (short ? 'f' : 'd') + to[1],
    )
    if (check) return result() + ' It gives check.'
    return result()
  }
  if (move.isEnPassant()) ideas.push('captures the pawn on ' + to[0] + from[1] + ' en passant')
  else if (move.captured) ideas.push('takes the ' + names[move.captured] + ' on ' + to)
  if (move.promotion) ideas.push('promotes to a ' + names[move.promotion])
  if (check) {
    if (fork.length > 1 && fork[0].piece === 'k') ideas.push('forks the king and ' + describe(fork[1]))
    else if (after.attackers(after.findPiece({ color: them, type: 'k' })[0], us).length > 1)
      ideas.push('gives double check')
    else ideas.push('gives check')
    if (ideas.length > 2) return result() + ' It gives check.'
    const target = attacks.find((t) => t.piece !== 'k')
    if (target && ideas.length === 1 && !ideas[0].startsWith('forks'))
      ideas.push('attacks ' + describe(target))
    return result()
  }
  // A pass is used only to identify a possible mate next turn. It never enters the game.
  const next = new Chess(move.after)
  next.move('--')
  const future = next.moves({ verbose: true })
  const threat = future.find((m) => m.san.endsWith('#'))
  if (threat) {
    if (!ideas.length && attacks.length) ideas.push('attacks ' + describe(attacks[0]))
    ideas.push('threatens ' + threat.san + ' on the next move')
    return result()
  }
  const legalAttacks = attacks.filter((t) => future.some((m) => m.to === t.square))
  const directFork = fork.filter((t) => future.some((m) => m.to === t.square && m.from === to))
  if (directFork.length > 1)
    ideas.push('forks ' + describe(directFork[0]) + ' and ' + describe(directFork[1]))
  else if (legalAttacks.length) ideas.push('attacks ' + describe(legalAttacks[0]))
  if (defenses[0]?.value > 12) ideas.push('protects ' + describe(defenses[0]))
  if (before.isCheck() && !move.captured)
    ideas.push(piece === 'k' ? 'moves the king out of check' : 'blocks the check')
  else if (before.isAttacked(from, them) && !after.isAttacked(to, them))
    ideas.push('moves the ' + name + ' out of attack')
  if (ideas.length >= 2) return result()
  const covered = center.filter((s) => !after.get(s) && direct(s))
  if (piece === 'p' && center.includes(to)) ideas.push('occupies the center')
  if (covered.length) ideas.push('controls ' + covered.join(' and '))
  if ('bn'.includes(piece) && from[1] === (us === 'w' ? '1' : '8') && to[1] !== from[1])
    ideas.push('develops the ' + name)
  if (defenses.length && !ideas.some((i) => i.startsWith('protects')))
    ideas.push('protects ' + describe(defenses[0]))
  if (!ideas.length && piece === 'p') {
    const adj = [-1, 1]
      .map(
        (offset) =>
          (String.fromCharCode(to.charCodeAt(0) + offset) +
            (Number(to[1]) + (us === 'w' ? 1 : -1))) as Square,
      )
      .filter((s) => SQUARES.includes(s) && direct(s))
    if (adj.length) ideas.push('controls ' + adj.join(' and '))
  }
  if (!ideas.length) {
    const controls = SQUARES.filter(
      (s) => !after.get(s) && direct(s) && !before.attackers(s, us).includes(from),
    )
    if (controls.length)
      ideas.push('brings ' + controls.slice(0, 2).join(' and ') + ' under the ' + name + '’s control')
    else ideas.push('moves the ' + name + ' from ' + from + ' to ' + to)
  }
  return result()
}
