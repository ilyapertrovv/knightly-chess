import bookData from './book.json'
import type { Color } from 'chess.js'
import type { Ply } from './game'
const book: Record<string, string[]> = bookData
export type Opening = { name: string; eco: string; ply: Ply }
export function openingFor(moves: Ply[], side?: Color): Opening | undefined {
  for (let i = moves.length - 1; i >= 0; i--) {
    const ply = moves[i]
    if (side && side !== ply.color) continue
    const row = book[ply.fen.split(' ').slice(0, 4).join(' ')]
    if (row) return { name: row[1], eco: row[0], ply }
  }
}
