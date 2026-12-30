import { useEffect, useState } from 'react'
import { read, save } from './game'
import type { Prefs } from './players'
type Item = { username: string; kind: 'challenge' | 'friend'; value: string; created: number }
async function request(action: string, body: object = {}) {
  const response = await fetch('/api/social', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...body }),
    signal: AbortSignal.timeout(8000),
  })
  const result = await response.json()
  if (!response.ok) throw Error(result.error || 'Inbox unavailable')
  return result
}
export function Sender({ code }: { code?: string }) {
  const [name, edit] = useState(''),
    [msg, status] = useState('')
  return (
    <div>
      <form
        className="row"
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await request(code ? 'challenge' : 'friend', { username: name.trim(), code })
            status('Sent to @' + name)
            edit('')
          } catch (e) {
            status((e as Error).message)
          }
        }}
      >
        <input
          aria-label="Member username"
          placeholder="Member username"
          required
          maxLength={20}
          value={name}
          onChange={(e) => edit(e.target.value)}
        />
        <button className="smallBtn">{code ? 'Challenge' : 'Request friendship'}</button>
      </form>
      <small role="status">{msg}</small>
    </div>
  )
}
export function useInbox(p: Prefs, active: boolean) {
  const [items, set] = useState<Item[]>([]),
    [error, fail] = useState('')
  const flags = p.flags ?? {}
  const friends = p.friends || ''
  useEffect(() => {
    if (!active) return
    let alive = true
    async function load() {
      try {
        await request('preferences', { friends, only: flags.only, offline: flags.offline })
        const result = await request('inbox')
        if (!alive) return
        const list: Item[] = result.items
        set(list)
        fail('')
        const last = read('lastNotice', 0)
        for (const x of list)
          if (x.created > last && flags.popups !== false && flags[x.kind] !== false)
            window.dispatchEvent(
              new CustomEvent('knightNotice', {
                detail:
                  (x.kind === 'friend' ? 'Friend request' : 'Challenge') +
                  ' from @' +
                  x.username +
                  ' · Open Notifications',
              }),
            )
        save('lastNotice', Math.max(last, ...list.map((x) => x.created)))
      } catch {
        if (alive) fail('Inbox unavailable. Reconnecting…')
      }
    }
    void load()
    const timer = setInterval(load, 45000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [active, friends, flags.only, flags.offline, flags.friend, flags.challenge, flags.popups])
  async function dismiss(x: Item) {
    try {
      await request('dismiss', x)
      set((list) => list.filter((y) => y !== x))
    } catch {
      fail('Unable to dismiss. Try again.')
    }
  }
  return { items, error, dismiss }
}
