import rights from './permissions.json'
import { useState, useEffect, useRef } from 'react'
import { ShieldCheck, Search, Radio, RefreshCw, ArrowLeft, Check } from 'lucide-react'
import { cloud, type Account } from './Account'
type Member = {
  id: string
  username?: string
  elo?: number
  plan: string
  ban: number
  warning: string
  seen: number
}
type RecordView = Member & {
 access?:Record<string,boolean>
  level: string
  coach: string
  award: string
  reason: string
  version: string
  permanent: boolean
  gift?: { plan: string; until: number }
  undo?: number
  log?: {
    at: number
    op: string
    reason: string
    before?: number
    after?: number
    days?: number
    award?: string
    plan?: string
  }[]
  games: { date: number; side: string; opponent: string; result: string; moves: string }[]
}
const date = (n: number) => (n ? new Date(n).toLocaleDateString() : '—')
const operations = [
  'Adjust Elo',
  'Set Elo',
  'Restore Elo',
  'Gift membership',
  'Revoke gift',
  'Gift title',
  'Remove title',
  'Warn',
  'Clear warning',
  'Suspend',
  'Ban',
  'Unban',
  'Private note',
]
export function Administrator({
  user,
  tournament,
  close,
}: {
  user: Account
  tournament: () => void
  close: () => void
}) {
  const [welcome, checklist] = useState<{accounts:number;named:number;complete:number}>()
  const [sort, order] = useState('Recent activity')
  const [players, list] = useState<Member[]>([]),
    [q, search] = useState(''),
    [filter, show] = useState('All'),
    [p, select] = useState<RecordView>(),
    [message, tell] = useState(''),
    [busy, wait] = useState(false)
  const [op, set] = useState(operations[0]),
    [reason, explain] = useState(''),
    [amount, change] = useState(''),
    [days, length] = useState(7),
    [plan, tier] = useState('Diamond'),
    [award, title] = useState('Founding Knight')
  const [section,page]=useState('Actions'),[rules,update]=useState<Record<string,boolean>>({}),[find,query]=useState('')
  const total=Object.values(rights).reduce((a,b)=>a+Object.keys(b).length,0)
  const [defaults,editDefaults]=useState<{version:string|null;access:Record<string,boolean>}>()
  const [onlyChanged,limit]=useState(false)
  const previous=defaults?.access||p?.access||{}
  const changed=[...new Set([...Object.keys(previous),...Object.keys(rules)])].filter(k=>previous[k]!==rules[k])
  async function editClub(){
    wait(true);tell('')
    try{
      const result=await cloud(user.subject,'defaults')
      editDefaults(result);update(result.access);explain('');query('');limit(false)
    }catch(e){tell((e as Error).message)}finally{wait(false)}
  }
  async function saveClub(){
    if(!defaults||!confirm('Apply '+changed.length+' changes to future player accounts? Existing accounts stay unchanged.'))return
    wait(true)
    try{
      await cloud(user.subject,'saveDefaults',{access:rules,version:defaults.version,reason:reason.trim()})
      editDefaults(undefined);explain('');tell('New player permissions saved.');limit(false)
    }catch(e){tell((e as Error).message)}finally{wait(false)}
  }
  const visible=Object.entries(rights).map(([group,items])=>({group,rows:Object.entries(items).filter(([key,name])=>
    (!onlyChanged||rules[key]!==undefined)&&[name,group,key].join(' ').toLowerCase().includes(find.trim().toLowerCase()))})).filter(g=>g.rows.length)
  const editor=<div className="permissionList">
    <b>{total} permissions · {Object.keys(rules).length} overrides</b>
    <p>Default follows the plan and player settings. Allow grants access. Block switches it off. Access to the parent game mode is still required.</p>
    <input aria-label="Search permissions" placeholder="Search by name or category" value={find} onChange={e=>query(e.target.value)}/>
    <div className="deskTabs"><button aria-pressed={onlyChanged} onClick={()=>limit(!onlyChanged)}>Overrides only</button>
    <button disabled={!changed.length} onClick={()=>update(previous)}>Undo edits</button>
    <button onClick={()=>update({})}>Reset to defaults</button></div>
    {!visible.length&&<small>No matching permissions.</small>}
    {visible.map(({group,rows})=><details key={group} open={!!find||onlyChanged||group==='Online & community'}>
      <summary>{group} · {rows.length}</summary>
      {rows.map(([id,name])=><label key={id}><span>{name}</span><select aria-label={name} disabled={busy} value={rules[id]===undefined?'default':rules[id]?'allow':'block'} onChange={e=>{const next={...rules};if(e.target.value==='default')delete next[id];else next[id]=e.target.value==='allow';update(next)}}><option value="default">Default</option><option value="allow">Allow</option><option value="block">Block</option></select></label>)}
    </details>)}
    {!!changed.length&&<small role="status">{changed.length} unsaved changes</small>}
  </div>
  const panel = useRef<HTMLElement>(null)
  async function load(id?: string, success = '') {
    wait(true)
    tell(success)
    try {
      if (id) {
        const record=(await cloud(user.subject,'player',{target:id})).player
        select(record);update(record.access||{});limit(false);query('')
        explain('')
        change('')
      } else {
        const all:Member[]=[]
        const totals={accounts:0,named:0,complete:0}
        let after:string|undefined
        do{
          const part=await cloud(user.subject,'directory',{paged:true,after})
          all.push(...part.players)
          totals.accounts+=part.welcome.accounts
          totals.named+=part.welcome.named
          totals.complete+=part.welcome.complete
          after=part.next
        }while(after)
        page('Actions')
        query('')
        list(all)
        checklist(totals)
        select(undefined)
      }
      panel.current?.scrollIntoView({ block: 'start' })
    } catch (e) {
      tell((e as Error).message)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    void load()
  }, [])
  async function manage() {
    const task=section==='Permissions'?'Access rules':op
    if (!p || busy || !confirm(task + ' for @' + (p.username || p.id) + '?\n' + reason.trim())) return
    wait(true)
    try {
      await cloud(user.subject, 'manage', {
        target: p.id,
        version: p.version,
        op:task,access:rules,
        amount: amount.trim() ? Number(amount) : null,
        days,
        plan,
        award,
        reason,
      })
      await load(p.id, task + ' saved.')
    } catch (e) {
      tell((e as Error).message)
      wait(false)
    }
  }
  const unavailable=busy?'Saving or loading player details…':
    section==='Permissions'&&!changed.length?'Change a permission before saving.':
    section==='Actions'&&op==='Restore Elo'&&p?.undo==null?'No prior rating correction is available.':
    section==='Actions'&&op==='Gift membership'&&p?.permanent?'This account already has permanent access.':
    section==='Actions'&&op==='Revoke gift'&&!p?.gift?'No gift to revoke.':
    section==='Actions'&&['Set Elo','Adjust Elo'].includes(op)&&(!amount.trim()||!Number.isInteger(Number(amount)))?'Enter a whole number for Elo.':
    reason.trim().length<3?'Add a reason of at least three characters.':''
  const others = players.filter((x) => x.id !== user.subject)
  const shown = others.filter(
    (x) =>
      ((x.username || '') + ' ' + x.id).toLowerCase().includes(q.trim().toLowerCase()) &&
      (filter === 'All' ||
        (filter === 'Suspended' ? x.ban : filter === 'Warned' ? x.warning : x.plan === filter)),
  )
  shown.sort((a,b) => {
    const names = (a.username||a.id).localeCompare(b.username||b.id)
    if (sort==='Username') return names
    if (sort==='Highest Elo') return (b.elo??-1)-(a.elo??-1)||names
    return (b.seen||0)-(a.seen||0)||names
  })
  if(defaults)return <section className="desk">
    <div className="deskTop"><button disabled={busy} onClick={()=>{if(!changed.length||confirm('Discard unsaved permission changes?')){editDefaults(undefined);limit(false);explain('');tell('')}}}><ArrowLeft size={16}/> Administrator</button></div>
    <h2>New player permissions</h2>
    <p>These rules apply when a new regular account first signs in. Existing players and permanent members keep their settings.</p>
    {editor}
    <label>Private reason<input value={reason} maxLength={180} placeholder="Why are you making this change?" onChange={e=>explain(e.target.value)}/></label>
    {message&&<p role="status">{message}</p>}
    <button className="primary" disabled={busy||!changed.length||reason.trim().length<3} onClick={saveClub}>Save new player defaults</button>
  </section>
  return (
    <section className="desk" ref={panel}>
      <div className="deskTop">
        <b>
          <ShieldCheck /> Administrator
        </b>
        <button onClick={close}>Close ×</button>
      </div>
      {!p&&<button className="broadcast permissionsLaunch" disabled={busy} onClick={editClub}>
        <ShieldCheck/><span><b>Permissions · {total}</b><small>Set defaults for new players</small></span>›
      </button>}
      <button className="broadcast" onClick={tournament}>
        <Radio />
        <span>
          <b>Tournament Analysis</b>
          <small>Follow a PGN · Maia predictions · Move grades</small>
        </span>
        ›
      </button>
      <div className="deskTop">
        {p ? (
          <button disabled={busy} onClick={() => load()}>
            <ArrowLeft size={16} /> Players
          </button>
        ) : (
          <h2>Players · {others.length}</h2>
        )}
        <button disabled={busy} onClick={() => load(p?.id)}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {!p ? (
        <>
          {welcome && <section className="welcomeCounts" aria-label="Welcome checklist">
            <div className="welcomeTitle"><b>Welcome checklist</b><strong>{welcome.accounts ? Math.round(100*welcome.complete/welcome.accounts)+'% complete' : 'No players yet'}</strong></div>
            {([['Signed in',welcome.accounts],['Username saved',welcome.named],['Level and coach saved',welcome.complete]] as const).map(([label,value])=>
              <div key={label}><span>{label}</span><progress aria-label={label} max={welcome.accounts||1} value={value}/><b>{value}</b></div>)}
            <small>{welcome.accounts-welcome.named} awaiting a username · {welcome.named-welcome.complete} awaiting level and coach</small>
            <small>All player accounts except yours. Level and coach are saved together.</small>
          </section>}
          <div className="deskSearch">
            <Search size={17} />
            <input
              aria-label="Find a player"
              placeholder="Search username or ID"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <select aria-label="Filter players" value={filter} onChange={(e) => show(e.target.value)}>
              {['All', 'Free', 'Gold', 'Diamond', 'Warned', 'Suspended'].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>
          <div className="deskOrder">
            <span aria-live="polite">{shown.length} of {others.length} players</span>
            <select aria-label="Sort players" value={sort} onChange={e=>order(e.target.value)}>
              {['Recent activity','Username','Highest Elo'].map(key=><option key={key}>{key}</option>)}
            </select>
          </div>
          {shown.map((x) => (
            <button className="memberRow" key={x.id} disabled={busy} onClick={() => load(x.id)}>
              <span>
                <b>{x.username ? '@' + x.username : 'Setup pending'}</b>
                <small>
                  {x.id.slice(0, 8)} · {x.plan} · Last seen {date(x.seen)} {x.ban ? '· Suspended' : x.warning ? '· Warned' : ''}
                </small>
              </span>
              <strong>{x.elo ?? '—'} Elo ›</strong>
            </button>
          ))}
          {!shown.length && (
            <p>
              {busy
                ? 'Loading players…'
                : others.length
                  ? 'No matches.'
                  : 'You’re signed in as the owner. Other players appear after their first sign-in. Select a player to change their permissions, Elo or membership.'}
            </p>
          )}
        </>
      ) : (
        <>
          <h2>
            @{p.username || 'Setup pending'} · {p.elo ?? '—'} Elo
          </h2>
          <small>{p.id}</small>
          <p>
            {p.level} · {p.coach || 'No coach'} ·{' '}
            {p.permanent
              ? 'Permanent Diamond'
              : p.gift && p.gift.until > Date.now()
                ? p.gift.plan + ' through ' + date(p.gift.until)
                : 'Free'}{' '}
            {p.award && '· ' + p.award}
          </p>
          {p.ban > Date.now() && (
            <p>
              Suspended {p.ban > 1e14 ? 'indefinitely' : 'until ' + date(p.ban)} · {p.reason}
            </p>
          )}
          {p.warning && <p>Warning · {p.warning}</p>}
          <div className="deskTabs">{['Actions','Permissions','Games','Log'].map(t=><button key={t} aria-pressed={section===t} onClick={()=>{page(t);explain('');tell('')}}>{t}</button>)}</div>
          {section==='Permissions'&&editor}
          {section==='Actions'&&<><div className="deskQuick">{['Adjust Elo','Gift membership','Gift title','Warn','Suspend','Unban'].map(t=><button key={t} aria-pressed={t===op} onClick={()=>{set(t);length(7);explain('')}}>{t}</button>)}</div>
          <div className="deskFields">
            <label>
              Action
              <select
                value={op}
                onChange={(e) => {
                  set(e.target.value)
                  length(7)
                  explain('')
                  change('')
                }}
              >
                {operations.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            {['Adjust Elo', 'Set Elo'].includes(op) && (
              <label>
                {op === 'Adjust Elo' ? 'Rating change (+/−)' : 'New Elo'}
                <input type="number" value={amount} onChange={(e) => change(e.target.value)} />
              </label>
            )}
            {op === 'Restore Elo' && (
              <p>{p.undo == null ? 'No correction to reverse' : 'Restore to ' + p.undo + ' Elo'}</p>
            )}
            {op === 'Gift membership' && (
              <label>
                Plan
                <select value={plan} onChange={(e) => tier(e.target.value)}>
                  <option>Gold</option>
                  <option>Diamond</option>
                </select>
              </label>
            )}
            {['Gift membership', 'Suspend'].includes(op) && (
              <label>
                Duration
                <select value={days} onChange={(e) => length(+e.target.value)}>
                  {(op === 'Suspend' ? [1, 3, 7, 30, 90] : [7, 30, 90, 365]).map((d) => (
                    <option value={d} key={d}>
                      {d} days
                    </option>
                  ))}
                </select>
              </label>
            )}
            {op === 'Gift title' && (
              <label>
                Title
                <select value={award} onChange={(e) => title(e.target.value)}>
                  {[
                    'Founding Knight',
                    'Tactics Ace',
                    'Endgame Artist',
                    'Club Champion',
                    'Mentor',
                    'Rising Star',
                  ].map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          </>}
          {['Actions','Permissions'].includes(section)&&<><label>
            {section==='Actions'&&['Warn', 'Ban', 'Suspend'].includes(op) ? 'Message visible to player' : 'Private reason'}
            <input
              value={reason}
              onChange={(e) => explain(e.target.value)}
              maxLength={180}
              placeholder="Required for the action log"
            />
          </label>
          <button
            className={'applyAction ' + (['Suspend', 'Ban'].includes(op) ? 'danger' : '')}
            disabled={!!unavailable}
            aria-describedby={unavailable?'actionReason':undefined}
            onClick={manage}
          >
            <Check size={16} />
            {section==='Permissions'?'Save permissions':op}
          </button>{unavailable&&<small id="actionReason">{unavailable}</small>}</>}
          {section==='Games'&&<details open>
            <summary>Game history · {p.games.length}</summary>
            {!p.games.length && <p>No completed games synced.</p>}
            {p.games.map((g, i) => (
              <details key={i}>
                <summary>
                  {date(g.date)} · {g.side} vs {g.opponent} · {g.result}
                </summary>
                <p>{g.moves}</p>
              </details>
            ))}
          </details>}
          {section==='Log'&&<details open>
            <summary>Action log · {p.log?.length || 0}</summary>
            {p.log?.map((entry, i) => (
              <p key={i}>
                <b>
                  {entry.op}{' '}
                  {entry.before != null ? entry.before + ' → ' + entry.after : entry.award || entry.plan}{' '}
                  {entry.days && entry.days + ' days'}
                </b>{' '}
                · {new Date(entry.at).toLocaleString()}
                <br />
                {entry.reason}
              </p>
            ))}
          </details>}
        </>
      )}
    </section>
  )
}
