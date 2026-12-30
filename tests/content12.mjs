import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import assert from 'node:assert/strict'
const read = (n) => JSON.parse(readFileSync('src/' + n + '.json'))
for (const name of ['masters', 'attack', 'defend', 'drills', 'trades']) {
  const set = read(name)
  console.log(
    name,
    set.length,
    'distinct positions',
    new Set(set.map((d) => (d.fen ?? d).split(' ').slice(0, 4).join(' '))).size,
  )
  for (const d of set) {
    const b = new Chess(d.fen ?? d)
    if (name === 'attack') assert(b.moves().some((m) => m.endsWith('#')))
    if (name === 'masters') assert(b.move(d.answer))
    if (name === 'defend') {
      let safe = 0,
        bad = 0
      for (const m of b.moves({ verbose: true })) {
        const next = new Chess(m.after)
        if (next.moves().some((x) => x.endsWith('#'))) bad++
        else safe++
      }
      assert(safe && bad, d)
    }
    if (name === 'drills') for (const m of d.moves) assert(b.move(m))
    if (name === 'trades')
      for (const m of d.options) {
        const x = new Chess(d.fen)
        assert(x.move(m.uci))
        assert(x.move(m.reply))
      }
  }
}
const hard = read('drills').filter((x) => x.rating >= 1400).length
console.log('Rush hard', hard, 'normal', 600 - hard)
assert(hard > 100 && hard < 500)
