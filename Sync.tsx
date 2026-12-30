import {serviceAuth} from './Google'
import { useEffect, useState } from 'react'
import { cloud, type Account } from './Account'
import { getProfile, read, save } from './game'

const allowed =
  /^(history|current|puzzleStats|titles|achievements|daily|trophies|rankGames|blindResults|memory|guide|labSolved|iqBest|iqRound|rushBest|season|lines|libraryPins|studyBot|tradeScore|tradeIndex|workload|arenaRecent|rivalGames|(?:exercise|step|repertoire|report)-.{1,128})$/
type Snapshot = Record<string, string>
function collect(profile = getProfile()) {
  const prefix = 'knightly-' + profile
  const out: Snapshot = {}
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue
    const name = key.slice(prefix.length),
      value = localStorage.getItem(key)
    if (allowed.test(name) && value !== null) out[name] = value
  }
  return out
}
function apply(data: Snapshot, version: string | null) {
  const prefix = 'knightly-' + getProfile()
  const previous = collect()
  for (const [key, value] of Object.entries(data)) {
    if (!allowed.test(key) || typeof value !== 'string') throw Error('Unsupported backup.')
    JSON.parse(value)
  }
  try {
    for (const key of Object.keys(previous)) localStorage.removeItem(prefix + key)
    for (const [key, value] of Object.entries(data)) localStorage.setItem(prefix + key, value)
    if (!save('backupVersion', version)) throw Error()
  } catch {
    for (const key of Object.keys(data)) localStorage.removeItem(prefix + key)
    for (const [key, value] of Object.entries(previous)) localStorage.setItem(prefix + key, value)
    throw Error('Device storage full. Clear some space and try again.')
  }
  location.reload()
}
export function useBackup(user?: Account) {
  const [status, show] = useState('Checking cloud backup…')
  const [restore, offer] = useState(false)
  const [retry, attempt] = useState(0)
  useEffect(() => {
    if (!user) return
    let stopped = false,
      busy = false,
      ready = false,
      dirty = false,
      timer = 0
    const controller=new AbortController()
    const request = (action: string, extra = {}) => cloud(user.subject, action, extra, action==='load'?controller.signal:undefined)
    const failed = (e: Error) => {
      if (!stopped) {
        show(e.message)
        offer(true)
      }
    }
    async function sync() {
      if (stopped || busy || !ready) return
      const data = collect()
      if (!Object.keys(data).length) return
      busy = true
      dirty = false
      show('Saving progress…')
      try {
        const result = await request('save', { data, version: read('backupVersion', null) })
        if (stopped) return
        if (!save('backupVersion', result.version)) throw Error('Device storage full.')
        show('Backed up · ' + new Date(result.saved).toLocaleString())
      } catch (e) {
        ready = false
        failed(e as Error)
      } finally {
        busy = false
        if (dirty) changed()
      }
    }
    function changed(evt?: Event) {
      if (evt && !allowed.test((evt as CustomEvent).detail)) return
      dirty = true
      clearTimeout(timer)
      timer = window.setTimeout(sync, 1300)
    }
    request('load')
      .then((result) => {
        if (stopped) return
        const local = collect(),
          any = Object.keys(local).length > 0
        if (result.data && result.version !== read('backupVersion', null)) {
          if (!any && !dirty) return apply(result.data, result.version)
          show(
            'Different cloud save · ' +
              new Date(result.saved).toLocaleString() +
              '. Auto-save paused to protect both copies.',
          )
          offer(true)
          return
        }
        ready = true
        offer(false)
        show(
          result.saved
            ? 'Backed up · ' + new Date(result.saved).toLocaleString()
            : 'Ready to back up games and training',
        )
        if (any && (!result.data || dirty || JSON.stringify(local) !== JSON.stringify(result.data))) changed()
      })
      .catch(failed)
    window.addEventListener('progressSaved', changed)
    return () => {
      stopped = true
      controller.abort()
      window.removeEventListener('progressSaved', changed)
      clearTimeout(timer)
    }
  }, [user?.subject, retry])
  async function recover(tag?:string) {
    if (!user) return
    try {
      const result = await cloud(user.subject, 'load', {tag})
      if (!result.data) {
        show('No cloud backup yet.')
        return
      }
      if (
        confirm(
          'Replace games and training on this device with the cloud copy from ' +
            new Date(result.saved).toLocaleString() +
            '? Download a local copy first if needed.',
        )
      )
        apply(result.data, result.version)
    } catch (e) {
      show((e as Error).message)
    }
  }
  return { status, restore, recover, retry: () => attempt((x) => x + 1) }
}
export function Progress({ user, sync }: { user?: Account; sync: ReturnType<typeof useBackup> }) {
  const [note, tell] = useState('')
  const [versions,list]=useState<{tag:string,saved:number}[]>()
  async function snapshots(){
    if(!user)return
    try{
      const response=await cloud(user.subject,'versions')
      list(response.versions);tell('')
    }catch(e){tell((e as Error).message)}
  }
  return (
    <div className="vault">
      {user && (
        <>
          <b>{user.owner ? 'Owner · Diamond' : (user.trial && user.trial.until > Date.now() ? user.trial.plan : 'Free')} · Account ID</b>
          <button
            className="smallBtn"
            onClick={() =>
              navigator.clipboard.writeText(user.subject).then(
                () => tell('Account ID copied'),
                () => tell(user.subject),
              )
            }
          >
            Copy ID
          </button>
          <small>{sync.status}</small>
          {sync.restore && (
            <>
              <button className="smallBtn" onClick={()=>sync.recover()}>
                Restore cloud copy
              </button>
              <button className="smallBtn" onClick={sync.retry}>
                Retry sync
              </button>
            </>
          )}
          {!Object.keys(collect()).length && Object.keys(collect('')).length > 0 && (
            <button
              className="smallBtn"
              onClick={() => {
                if (confirm('Copy guest games and training into this account?')) apply(collect(''), null)
              }}
            >
              Copy guest progress
            </button>
          )}
        </>
      )}
      <button
        className="smallBtn"
        onClick={() => {
          const a = document.createElement('a')
          a.href = URL.createObjectURL(new Blob([JSON.stringify(collect())], { type: 'application/json' }))
          a.download = 'Knightly-progress.json'
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 5000)
        }}
      >
        Download progress
      </button>
      {user&&serviceAuth&&<>
       <button className="smallBtn" onClick={snapshots}>Version history</button>
       {versions&&<div className="versionList"><b>Last five cloud saves</b>
        {!versions.length&&<small>No backups yet.</small>}
        {versions.map(v=><button className="smallBtn" key={v.tag} onClick={()=>sync.recover(v.tag)}>Restore · {new Date(v.saved).toLocaleString()}</button>)}</div>}
      </>}
      {note && <small role="status">{note}</small>}
    </div>
  )
}
