import { Chess, type Square } from 'chess.js'
import { explain } from './explain'
import { plan } from './Guides'
export function checkIdea(
  fen: string,
  uci: string,
  idea: string,
  reply: string | undefined,
  mentor: number,
) {
  const b = new Chess(fen),
    m = b.move(uci)
  const facts = [
    {
      pattern: /\b(check|checks)\b/i,
      ok: b.isCheck(),
      yes: 'The move gives check.',
      no: 'The enemy king is not in check.',
    },
    {
      pattern: /\b(capture|take|takes|recapture)\b/i,
      ok: !!m.captured,
      yes: 'This is a capture.',
      no: 'This move captures nothing.',
    },
    {
      pattern: /\b(center|centre|central)\b/i,
      ok: ['d4', 'e4', 'd5', 'e5'].some(
        (s) => m.to === s || b.attackers(s as Square, m.color).includes(m.to),
      ),
      yes: 'The moved piece occupies or attacks the center.',
      no: 'The moved piece does not directly control a central square.',
    },
  ]
  const claim = facts.find((f) => f.pattern.test(idea))
  const detail =
    mentor === 2
      ? plan(fen, uci)
      : mentor === 1 && reply
        ? 'Calculate the reply ' + b.move(reply).san + '. ' + explain(m.after, reply)
        : explain(fen, uci)
  return (claim ? (claim.ok ? claim.yes : claim.no) + ' ' : 'Compare your plan with this line. ') + detail
}
