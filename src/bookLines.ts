import type { Line } from './game'
import { DEFAULT_POSITION } from 'chess.js'
export type Entry = [string, string, string]
declare const __OPENINGS__: Entry[]
export const book = __OPENINGS__
export const routes = book.map((entry) => ({
  entry,
  san: entry[2]
    .replace(/\d+\.\s*/g, '')
    .trim()
    .split(/\s+/),
}))

const prefixes = new Set<string>()
for (const { san } of routes) {
  let prefix = ''
  for (const m of san) {
    prefix += ' ' + m
    prefixes.add(prefix)
  }
}
export function bookLength(line: Line) {
  if (line.base !== DEFAULT_POSITION) return 0
  let prefix = '',
    count = 0
  for (const m of line.moves) {
    prefix += ' ' + m.san
    if (!prefixes.has(prefix)) break
    count++
  }
  return count
}
