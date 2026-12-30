import {pair,settle,arenaResults} from './pairing.mjs'
import {Chess} from 'chess.js'
import {randomBytes} from 'node:crypto'
const limits=[1,2,3,3,5,5,10,10,15,30,0], bonus=[0,1,0,2,0,3,0,5,10,0,0]
// Heartbeats are separate from the position so they cannot race the move CAS.
async function presence(store,game,side,now){
 const key='presence/'+game.code+'/'+game.id+'/'
 const peer=side==='w'?'b':'w'
 const [me,them]=await Promise.all([side,peer].map(c=>store.get(key+c,{type:'json'})))
 const gap=now-(me?.at??game.since)
 const start=gap>14000?now:(me?.start??game.since)
 if(!me||gap>=(store.wake?100:1200))await store.setJSON(key+side,{at:now,start})
 // Require a continuously connected witness. Restart grace after a shared outage.
 const absent=Math.max(0,now-Math.max(start,them?.at??game.since))
 const mine=Math.max(0,now-Math.max(them?.start??game.since,me?.at??game.since))
 return {absent,mine:them&&now-them.at<14000?mine:0}
}
function card(input,p){
 const avatar=input?.avatar
 const country=input?.country
 return {elo:p.elo||0,country:typeof country==='string'&&/^[A-Z]{2}$/.test(country)?country:undefined,
 avatar:p.access?.avatar!==false&&typeof avatar==='string'&&avatar.length<24000&&/^data:image\/(?:jpeg;base64,\/9j\/|webp;base64,UklGR)[a-zA-Z0-9+/]+=*$/.test(avatar)?avatar:undefined}
}
const win=c=>c==='w'?'1-0':'0-1'
export async function room(store,id,b,reply,error,now=Date.now(),retry=1){
 const {action,uci,time}=b
 const member=await store.get('players/'+id,{type:'json'})
 if(!member?.username||member.ban>now||member.access?.Play===false||member.access?.['mode.online']===false)return error('Sign in and finish your profile to play online.',403)
 if(action==='standings'){const hour=Math.floor(now/3600000);return reply({leaders:await arenaResults(store,hour),minutes:60-Math.floor(now%3600000/60000)})}
 const required=action==='find'?(b.rated===true?'online.rated':'online.casual'):action==='create'?'online.create':action==='join'?'online.join':null
 if(required&&member.access?.[required]===false)return error('This game mode is disabled for your account.',403)
 if(action==='find'||action==='stop')return pair(store,id,member,b,reply,error,now,limits,code=>room(store,id,{action:'poll',code,card:b.card},reply,error,now))
 const code=action==='create'?randomBytes(6).toString('hex').toUpperCase():b.code
 if(typeof code!=='string'||!(/^[0-9A-F]{12}$/).test(code))return error('Enter a 12-character room code.')
 const key='rooms/'+code
 const old=await store.getWithMetadata(key,{type:'json'})
 const fresh=(time)=>({id:now,code,players:{},members:{},time,times:{w:limits[time]*60000,b:limits[time]*60000},moves:[],chat:[],plans:{},since:now})
 let game=old?.data,dirty=false
 if(action==='create'){
 if(old||!Number.isInteger(time)||time<0||time>=limits.length)return error('Choose another clock.')
 game=fresh(time);game.members.w=id;dirty=true
 game.hostBlack=b.color==='black'||(b.color==='random'&&randomBytes(1)[0]<128)
 game.quiet=b.quiet===true
 }else if(!game||now-game.since>86400000)return error('Room not found or expired.',404)
 if(action==='join'&&!game.members.b&&game.members.w!==id&&!game.result){
 if(game.hostBlack){
  for(const field of ['members','players','plans','cards'])if(game[field]){game[field].b=game[field].w;delete game[field].w}
  game.members.w=id
 }else game.members.b=id
 game.since=now;dirty=true
 }
 const side=game.members.w===id?'w':game.members.b===id?'b':null
 if(!side)return error('This room is full or closed.',403)
 const other=side==='w'?'b':'w'
 if(dirty){
 game.players[side]=member.username
 game.plans[side]=member.permanent?'Diamond':member.gift?.until>now?member.gift.plan:null
 }
 // Accept only public card fields. Never trust a rating supplied by a client.
 if(action!=='live'&&!game.result&&!game.cards?.[side]&&(dirty||b.card)){
  game.cards??={}
  game.cards[side]=card(b.card,member)
  dirty=true
 }
 const n=game.moves.length,turn=n%2?'b':'w'
 const elapsed=()=>game.members.b&&!game.result?Math.max(0,now-game.since):0
 const end=(result,reason)=>{game.result=result;game.reason=reason;game.offer=null;dirty=true}
 const seen=game.members.b&&!game.result&&game.time!==11&&action!=='live'?await presence(store,game,side,now):{absent:0,mine:0}
 const late=Math.max(seen.absent,seen.mine)-60000
 const overtime=limits[game.time]?elapsed()-game.times[turn]:-Infinity
 if(!game.result&&late>=0&&late>overtime){
  end(win(seen.absent>=60000?side:other),'Disconnected for 60 seconds')
 }else if(!game.result&&overtime>=0){
 game.times[turn]=0
 const board=new Chess(game.moves.at(-1)?.fen)
 const enemy=board.board().flat().filter(p=>p&&p.color!==turn&&p.type!=='k')
 end(!enemy.length?'1/2-1/2':win(turn==='w'?'b':'w'),'Time expired')
 }else if(!['create','join','poll','recover','live'].includes(action)){
 if(game.id!==b.id||(action!=='chat'&&b.ply!==n))return error('Position changed. Wait for the board to refresh.',409)
 if(action==='rematch'&&!game.pool&&game.result&&game.members.b){
 if(game.again===other){
 const prev=game
 game=fresh(prev.time)
 game.quiet=prev.quiet
 for(const k of ['members','players','plans','cards'].filter(k=>prev[k]))game[k]={w:prev[k].b,b:prev[k].w}
 }else game.again=side
 }else if(game.result)return error('Game ended.')
 else if(action==='abort'&&n<2)end('1/2-1/2','Aborted')
 else if(!game.members.b)return error('Waiting for a friend.')
 else if(action==='resign')end(win(other),'Resignation')
 else if(action==='draw'){
 if(game.offer===other)end('1/2-1/2','Draw agreed')
 else game.offer=side
 }else if(action==='decline'&&game.offer===other)game.offer=null
 else if(action==='chat'){
  if(game.quiet)return error('Chat is off in this room.',403)
  const text=typeof b.text==='string'?b.text.replace(/[\u0000-\u001f\u007f\u202a-\u202e]/g,' ').trim():''
  if(!text||text.length>240)return error('Enter a message up to 240 characters.')
  const [peer,links]=await Promise.all([store.get('players/'+game.members[other],{type:'json'}),store.get('club/friendships',{type:'json'})])
  if(links?.some(l=>l.block&&((l.a===id&&l.b===game.members[other])||(l.b===id&&l.a===game.members[other]))))return error('Chat is unavailable.',403)
  if(member.access?.['chat.send']===false||!peer||peer.access?.['chat.receive']===false)return error('Chat is unavailable.',403)
  if(b.messageId!==undefined&&!/^[a-f0-9-]{36}$/.test(typeof b.messageId==='string'?b.messageId:''))return error('Invalid message ID.')
  const sent=b.messageId&&game.chat.find(m=>m.side===side&&m.messageId===b.messageId)
  if(sent&&sent.text!==text)return error('Message ID already used.',409)
  if(!sent){
  if(game.chat.some(m=>m.side===side&&now-m.at<900))return error('Please wait before sending again.',429)
  dirty=true
  game.chat=[...game.chat.slice(-49),{side,text,at:now,messageId:b.messageId}]
  }else dirty=false
 }
 else if(action==='move'){
 if(side!==turn||typeof uci!=='string'||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))return error('Check the move and whose turn it is.')
 const board=new Chess(game.moves.at(-1)?.fen)
 let move
 try{move=board.move(uci)}catch{return error('Illegal move.')}
 const ms=elapsed()
 // Private casual games only. No resurrection after a flag, no refund above
 // time spent, no more than one second over a game for either player.
 const credit=!game.pool&&limits[game.time]?Math.max(0,Math.min(ms,50,
  1000-(game.lagUsed?.[side]||0),store.transit?.(id,code,game.id)||0)):0
 if(credit){game.lagUsed??={w:0,b:0};game.lagUsed[side]+=credit}
 if(limits[game.time])game.times[side]+=bonus[game.time]*1000-ms+credit
 game.moves.push({fen:move.after,uci:move.lan,san:move.san,color:side,num:1+Math.floor(n/2),ms,remaining:{...game.times}})
 game.since=now;game.offer=null
 const pos=fen=>fen.split(' ').slice(0,4).join(' ')
 if(board.isCheckmate())end(win(side),'Checkmate')
 else if(board.isDraw()||[new Chess().fen(),...game.moves.map(m=>m.fen)].filter(f=>pos(f)===pos(move.after)).length>=3)end('1/2-1/2','Draw')
 }else return error('Unknown room action.')
 if(action!=='chat')dirty=true
 }
 if(dirty){
 game.rev=(game.rev||0)+1
 const write=await store.setJSON(key,game,old?{onlyIfMatch:old.etag}:{onlyIfNew:true})
 if(!write.modified&&retry>0&&['chat','move','poll'].includes(action))return room(store,id,b,reply,error,now,retry-1)
 if(!write.modified)return error('Room updated. Try again.',409)
 }
 if(game.pool&&game.result&&!game.settled)await settle(store,game)
 if(action==='live')return reply({live:!!game.members.b&&!game.result})
 const {members,since,...view}=game
 view.chat=(game.chat||[]).map(({messageId,...message})=>message)
 if(member.access?.['chat.receive']===false)view.chat=view.chat.filter(m=>m.side===side)
 view.away=seen.absent>=10000&&!game.result?Math.max(0,60000-seen.absent):null
 view.rev=game.rev||0
 // Idle updates carry only clock and connection information.
 if(action==='poll'&&b.compact===true&&b.id===game.id&&b.rev===view.rev&&!game.result&&b.ply===n&&member.access?.['chat.receive']!==false){
  return reply({unchanged:true,code,id:game.id,rev:view.rev,away:view.away,elapsed:elapsed(),times:game.times,turn})
 }
 return reply({...view,side:members.w===id?'w':'b',token:code,elapsed:elapsed()})
}
