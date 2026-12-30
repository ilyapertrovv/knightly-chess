import {studyRoom} from './study.mjs'
import {social} from './social.mjs'
import {support} from './support.mjs'
import goldLines from './gold.mjs'
const allowedKeys=new Set(["online.rated", "online.casual", "online.create", "online.join", "friends.send", "friends.receive", "chat.send", "chat.receive", "invite.send", "invite.receive", "goldLines", "Play", "Analysis", "Study", "History", "Custom Starting Positions", "Arena", "Champions League", "Bot Draft Mode", "Stats", "Learn", "Puzzles", "Puzzle Rush", "Defense", "Patterns", "Openings", "Train", "Guess the Elo", "Find the Punishment", "Chess Vision", "Calculation Trainer", "Chess IQ Test", "Grandmaster Challenge", "Invisible Threats", "Bot Blind Test", "Trade or Keep", "Rival Scouting", "Bot Power Rankings", "Rival System", "Endgame Laboratory", "mode.local", "mode.online", "mode.max", "mode.rated", "mode.maia", "mode.coach", "mode.style", "mode.clubBot", "mode.dragon", "mode.rodent", "pieces.classic", "pieces.pearl", "pieces.regal", "pieces.glacier", "pieces.walnut", "flags.feedback", "flags.skills", "flags.narrate", "flags.ratings", "flags.badges", "flags.premove", "flags.voice", "flags.daily", "flags.recommended", "flags.featured", "flair", "avatar", "backup", "restore", "coachChoice"])
const options = { type: 'json' }
const day = 86400000
const levels = { Beginner: 100, Amateur: 250, Advanced: 500, Expert: 1000 }
const coaches = ['Guide', 'Tactician', 'Strategist']
const key = (id) => 'players/' + id
export function blocked(p) {
  return p.ban > Date.now()
}
export function identity(p) {
  return {
    access:p.access||{},elo: p.elo,
    level: p.level,
    coach: p.coach,
    award: p.award||null,
    warning: p.warning||null,
    ban: blocked(p) ? p.ban : 0,
    reason: blocked(p) ? p.reason : '',
    trial: p.gift?.until > Date.now() ? p.gift : null,
  }
}
export async function desk({ u, owner, permanent, store, body, reply, error, uuid }) {
  const { action, target, version, op, amount, reason, level, coach, plan, days, award } = body
  const self = key(u.id)
  if(action==='studyRoom')return studyRoom({store,u,body,reply,error})
  if(action==='support')return support({store,body,u,owner,reply,error,uuid})
  if(action==='social')return social({store,body,u,reply,error,uuid})
  const username = String(u.userMetadata?.knightly?.username || '').slice(0, 20)
  const get = async (id) => await store.getWithMetadata(key(id), options)
  const write = async (id, p, old) =>
    store.setJSON(key(id), p, old ? { onlyIfMatch: old.etag } : { onlyIfNew: true })
  const now = Date.now()
  if(action==='goldLines'){
    const p=(await get(u.id))?.data || {}
    if(blocked(p)||p.access?.Openings===false||p.access?.goldLines===false||(!permanent&&p.access?.goldLines!==true&&!['Gold','Diamond'].includes(identity(p).trial?.plan)))return error('Gold or Diamond required.',403)
    return reply({lines:goldLines})
  }
  if (action === 'session' || action === 'setup') {
    for (let attempt = 0; attempt < 3; attempt++) {
      const old = await get(u.id)
      const p = { ...old?.data }
      if (!p.joined) {
        if(!permanent&&!p.access)p.access=(await store.get('club/newPlayerRules',options))?.access||{}
        p.joined = now
        p.gift = null
      }
      if (action === 'setup') {
        if (blocked(p)) return error('Suspended account.', 403)
        if (!Object.hasOwn(levels, level) || !coaches.includes(coach) || !username)
          return error('Choose a username, player level and coach.')
        if(p.level && p.access?.coachChoice===false && p.coach!==coach)return error('Coach changes disabled.',403)
        if (!p.level) {
          p.level = level
          p.elo = levels[level]
        }
        p.coach = coach
      }
      if (
        !old?.data.joined ||
        p.username !== username ||
        p.permanent !== permanent ||
        action === 'setup' ||
        now - p.seen > day
      ) {
        Object.assign(p, { username, seen: now, permanent })
        if (!(await write(u.id, p, old)).modified) continue
      }
      const info = identity(p)
      return reply({
        ...info,
        owner,
        permanent,
        trial: permanent ? { plan: 'Diamond', until: 253402300799000 } : info.trial,
      })
    }
    return error('Account busy. Retry.', 409)
  }
  if (action === 'load' || action === 'save') {
    const p = await store.get(self, options)
    if (blocked(p || {})) return error('Account suspended.', 403)
    if(p?.access?.[action==='load'?'restore':'backup']===false)return error('Cloud access restricted by administrator.',403)
    return null
  }
  if (!owner) return error('Owner only.', 403)
  if(action==='defaults'||action==='saveDefaults'){
    const key='club/newPlayerRules', old=await store.getWithMetadata(key,options)
    if(action==='defaults')return reply({access:old?.data.access||{},version:old?.etag||null,updated:old?.data.updated||0})
    const access=body.access
    if(!access||typeof access!=='object'||Array.isArray(access)||Object.entries(access).some(([k,v])=>!allowedKeys.has(k)||typeof v!=='boolean')||typeof reason!=='string'||reason.trim().length<3||reason.length>180)return error('Choose valid permissions and add a reason.')
    if(version!==(old?.etag||null))return error('Defaults changed. Reopen Permissions.',409)
    const result=await store.setJSON(key,{access,updated:now,reason:reason.trim(),previous:old?.data.access||{}},old?{onlyIfMatch:old.etag}:{onlyIfNew:true})
    if(!result.modified)return error('Another update arrived. Reopen Permissions.',409)
    return reply({ok:true})
  }
  if (action === 'directory') {
    const paged=body.paged===true&&store.playerPage
    if(paged&&body.after!==undefined&&(typeof body.after!=='string'||!uuid.test(body.after)))return error('Invalid cursor.')
    const rows=paged?store.playerPage(body.after||''):null
    const next=rows?.length>100?rows[99].k.slice(8):null
    const blobs = rows?rows.slice(0,100):store.scan ? store.scan('players/') : (await store.list({prefix:'players/'})).blobs
    const players = []
    // Count setup milestones in the existing owner-only directory pass.
    const welcome = { accounts: 0, named: 0, complete: 0 }
    for(const b of blobs){
          const id=(b.k??b.key).slice(8)
          const p=store.scan?JSON.parse(b.data):await store.get(b.key,options)
          if(!p)continue
          if (id !== u.id) {
            welcome.accounts++
            if (p.username?.trim()) {
              welcome.named++
              if (p.level && p.coach) welcome.complete++
            }
          }
          players.push({
            id,
            username: p.username,
            elo: p.elo,
            ban: blocked(p),
            warning: !!p.warning,
            seen: p.seen,
            plan: p.permanent ? 'Diamond' : identity(p).trial?.plan || 'Free',
          })
    }
    return reply({ players, welcome, next })
  }
  if (typeof target !== 'string' || !uuid.test(target) || target === u.id)
    return error('Select a different player.')
  const old = await get(target)
  if (!old) return error('Player not found.', 404)
  const p = old.data
  if (action === 'player') {
    const backup = await store.get('backup/' + target, options)
    let games = []
    try {
      const history = JSON.parse(backup?.data?.history || '[]')
      if (Array.isArray(history))
        games = history
          .slice(0, 50)
          .filter((g) => g?.result && g.result !== '*' && Array.isArray(g.moves))
          .map((g) => ({
            date: Number(g.id) || 0,
            side: g.side === 'b' ? 'Black' : 'White',
            opponent: String(g.players?.[g.side === 'b' ? 'w' : 'b'] || 'Opponent').slice(0, 45),
            result: String(g.result).slice(0, 10),
            moves: g.moves
              .slice(0, 500)
              .map((m) => String(m?.san || '').slice(0, 12))
              .join(' '),
          }))
    } catch {}
    return reply({ player: { ...p, version: old.etag, id: target, games, saved: backup?.saved } })
  }
  if (action !== 'manage') return error('Unknown action.')
  if (version !== old.etag) return error('Player changed. Refresh before editing.', 409)
  if (typeof reason !== 'string' || reason.trim().length < 3 || reason.length > 180)
    return error('Give a reason (3–180 characters).')
  const audit = { at: now, op, reason: reason.trim() }
  switch (op) {
    case 'Access rules': {
      const changes=body.access
      if(!changes||typeof changes!=='object'||Array.isArray(changes)||Object.entries(changes).some(([k,v])=>!allowedKeys.has(k)||typeof v!=='boolean'))return error('Invalid permission.')
      audit.reason=reason.trim()+' · '+[...allowedKeys].filter(k=>p.access?.[k]!==changes[k]).map(k=>k+' '+(changes[k]===undefined?'default':changes[k]?'allowed':'blocked')).join(', ')
      p.access=changes
      break
    }
    case 'Adjust Elo':
    case 'Set Elo':
      if (!Number.isInteger(amount) || Math.abs(amount) > 4000 || p.elo == null)
        return error('Player must finish setup. Enter a whole number.')
      audit.before = p.elo
      p.elo = op === 'Set Elo' ? amount : p.elo + amount
      if (p.elo < 0 || p.elo > 4000) return error('Rating must stay between 0 and 4000.')
      audit.after = p.elo
      p.undo = audit.before
      break
    case 'Restore Elo':
      if (!Number.isInteger(p.undo)) return error('No rating change to reverse.')
      audit.before = p.elo
      p.elo = p.undo
      delete p.undo
      audit.after = p.elo
      break
    case 'Warn':
      p.warning = audit.reason
      break
    case 'Clear warning':
      delete p.warning
      break
    case 'Suspend':
      if (![1, 3, 7, 30, 90].includes(days)) return error('Choose a suspension length.')
      p.ban = now + day * days
      p.reason = audit.reason
      audit.days = days
      break
    case 'Ban':
      p.ban = 253402300799000
      p.reason = audit.reason
      break
    case 'Unban':
      delete p.ban
      delete p.reason
      break
    case 'Gift membership':
      if (p.permanent || !['Gold', 'Diamond'].includes(plan) || ![7, 30, 90, 365].includes(days))
        return error('Choose an eligible player and plan.')
      p.gift = { plan, until: Math.max(now, p.gift?.plan === plan ? p.gift.until : 0) + days * day }
      audit.plan = plan
      audit.days = days
      break
    case 'Revoke gift':
      p.gift = null
      break
    case 'Gift title':
      if (
        ![
          'Founding Knight',
          'Tactics Ace',
          'Endgame Artist',
          'Club Champion',
          'Mentor',
          'Rising Star',
        ].includes(award)
      )
        return error('Choose a title.')
      p.award = award
      audit.award = award
      break
    case 'Remove title':
      delete p.award
      break
    case 'Private note':
      break
    default:
      return error('Invalid operation.')
  }
  p.log = [audit, ...(p.log || [])].slice(0, 100)
  if (!(await write(target, p, old)).modified) return error('Player changed. Refresh before editing.', 409)
  return reply({ ok: true })
}
