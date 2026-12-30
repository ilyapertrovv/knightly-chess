import {randomBytes,randomInt} from 'node:crypto'
const opts={type:'json'}
const read=(store,key)=>store.getWithMetadata(key,opts)
const change=(store,key,obj,old)=>store.setJSON(key,obj,old?{onlyIfMatch:old.etag}:{onlyIfNew:true})
const eligible=(p,now)=>p?.username&&Number.isInteger(p.elo)&&!(p.ban>now)&&p.access?.Play!==false&&p.access?.['mode.online']!==false
const badge=(p,now)=>p.permanent?'Diamond':p.gift?.until>now?p.gift.plan:null
export async function pair(store,id,member,b,reply,error,now,limits,poll){
 const {time,action}=b,rated=b.rated===true
 const arena=b.arena===true&&rated&&time===2?Math.floor(now/3600000):undefined
 if(action!=='stop'&&(!Number.isInteger(time)||!limits[time]||!eligible(member,now)))return error('Choose a timed game and finish your profile.')
 const key='club/queue'
 for(let attempt=0;attempt<6;attempt++){
  const old=await read(store,key)
  const q=(old?.data||[]).filter(x=>now-x.at<(x.code?86400000:14000))
  const current=q.find(x=>x.id===id)
  if(current?.code){
   const game=await store.get('rooms/'+current.code,opts)
   if(game&&!game.result)return poll(current.code)
   if(game?.pool&&!game.settled)await settle(store,game)
  }
  const rest=q.filter(x=>x.id!==id)
  if(action==='stop'){
    if(!current||(await change(store,key,rest,old)).modified)return reply({waiting:false})
    continue
  }
  const start=current&&!current.code&&current.time===time&&current.rated===rated&&current.arena===arena?current.start:now
  const waiting=rest.filter(x=>!x.code&&x.time===time&&x.rated===rated&&x.arena===arena)
  const blocks=waiting.length?(await store.get('club/friendships',opts)||[]).filter(l=>l.block&&(l.a===id||l.b===id)):[]
  const peer=waiting.filter(x=>!blocks.some(l=>l.a===x.id||l.b===x.id)).sort((a,b)=>Math.abs(a.elo-member.elo)-Math.abs(b.elo-member.elo))[0]
  const p=peer&&await store.get('players/'+peer.id,opts)
  if(!peer||!eligible(p,now)||p.access?.[rated?'online.rated':'online.casual']===false){
    if(!peer&&current&&!current.code&&current.time===time&&current.rated===rated&&current.arena===arena&&now-current.at<5000)return reply({waiting:true})
    const next=rest.filter(x=>x!==peer)
    next.push({arena,id,time,rated,at:now,start,elo:member.elo})
    if((await change(store,key,next,old)).modified)return reply({waiting:true})
    continue
  }
  const code=randomBytes(6).toString('hex').toUpperCase()
  const players=[[id,member],[peer.id,p]]
  if(randomInt(2))players.reverse()
  const ms=limits[time]*60000
  const game={arena,code,id:now,since:now,time,players:{},members:{},plans:{},times:{w:ms,b:ms},moves:[],chat:[],paired:true}
  if(rated){game.pool=arena!==undefined?"Arena":"Rated";game.ratings={}}
  for(const [i,side] of ['w','b'].entries()){
   const [uid,profile]=players[i]
   game.members[side]=uid;game.players[side]=profile.username;game.plans[side]=badge(profile,now)
   if(rated)game.ratings[side]={r:profile.elo,n:profile.ratedCount||0}
  }
  // Publish both assignments in a single conditional write. Only the winning assignment can be discovered.
  if(!(await store.setJSON('rooms/'+code,game,{onlyIfNew:true})).modified)continue
  const next=rest.filter(x=>x!==peer).concat(players.map(([uid])=>({id:uid,code,at:now})))
  if((await change(store,key,next,old)).modified)return poll(code)
 }
 return error('Queue busy. Please search again.',409)
}
export async function settle(store,game){
 if(!game.pool||!game.result||game.settled)return
 const eligible=game.reason!=='Aborted'&&game.moves.length>=2
 const score=game.result==='1-0'?1:game.result==='0-1'?0:.5
 const delta=eligible?Math.round(32*(score-1/(1+10**((game.ratings.b.r-game.ratings.w.r)/400)))):0
 const changes={}
 for(const side of ['w','b']){
  const key='players/'+game.members[side]
  for(let i=0;i<6;i++){
   const old=await read(store,key)
   const p=structuredClone(old.data)
   const existing=p.ratedHistory?.find(x=>x.code===game.code)
   if(existing){changes[side]=existing;break}
   const rating=Math.min(4000,Math.max(0,p.elo+(side==='w'?delta:-delta)))
   const row={code:game.code,at:game.id,time:game.time,before:p.elo,after:rating,delta:rating-p.elo,counted:eligible}
   if(eligible){p.elo=rating;p.ratedCount=(p.ratedCount||0)+1;delete p.undo}
   p.ratedHistory=[row,...(p.ratedHistory||[])].slice(0,150)
   if((await change(store,key,p,old)).modified){changes[side]=row;break}
  }
  if(!changes[side])throw Error('Rating update pending')
 }
 const key='rooms/'+game.code,old=await read(store,key)
 if(eligible&&game.arena!==undefined)await arenaResults(store,game.arena,game)
 game.changes=changes;game.settled=true
 if(!old.data.settled)await change(store,key,game,old)
}

// Store one result per game in the hourly arena, independent of Elo.
export async function arenaResults(store,hour,game){
 const key='hourly/'+hour
 for(let i=0;i<8;i++){
  const old=await read(store,key)
  const table=old?.data||{games:[],scores:{}}
  if(!game)return Object.values(table.scores).sort((a,b)=>b.points-a.points||a.games-b.games).slice(0,10)
  if(table.games.includes(game.code)||table.games.length>=5000)return
  table.games.push(game.code)
  for(const side of ['w','b']){
   const id=game.members[side]
   const s=table.scores[id]??={name:game.players[side],games:0,points:0}
   s.games++
   s.points+=game.result==='1/2-1/2'?1:game.result===(side==='w'?'1-0':'0-1')?2:0
  }
  if((await change(store,key,table,old)).modified)return
 }
 throw Error('Standings update pending')
}
