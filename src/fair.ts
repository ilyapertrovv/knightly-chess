import { read, save } from './game'

type Entry = { code: string; token: string; checked: number }
const key = 'liveGames'
const games = () => read<Entry[]>(key, [])
export function rememberLive(room: Entry, live: boolean) {
  const rest = games().filter((x) => x.code !== room.code)
  if (live) rest.push({ code: room.code, token: room.token, checked: room.checked })
  save(key, rest)
}
// Other Knightly tabs share the restriction. Recheck games that may have
// ended while this player was away, without requesting moves or chat.
export async function checkFairPlay() {
  for (const entry of games()) {
    if (Date.now() - entry.checked > 5000) {
      const res = await fetch('/.netlify/functions/knightly?room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'live', code: entry.code, token: entry.token }),
        signal: AbortSignal.timeout(5000),
      })
      if (res.status === 404 || (res.ok && (await res.json()).live === false)) {
        rememberLive(entry, false)
        continue
      }
      if (res.ok) rememberLive({ ...entry, checked: Date.now() }, true)
    }
    throw Error('Fair play • Finish your game in Play Online to use engines.')
  }
}
