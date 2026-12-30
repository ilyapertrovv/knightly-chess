import assert from 'node:assert/strict'
import {storage} from '../ship/storage.mjs'
import {room} from '../ship/logic/game.mjs'
import {mkdtempSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
const db=storage(mkdtempSync('/dev/shm/rules289-')),s=db.store
const [a,b,c]=[randomUUID(),randomUUID(),randomUUID()]
const w='players/'+a,z='players/'+b
s.setJSON(w,{username:'Alicia',elo:1522})
s.setJSON(z,{username:'Ben',elo:1482})
s.setJSON('players/'+c,{username:'Charlie',elo:902})
let time=Date.now(),code,id,ply=0
async function req(who,action,args={},status=200){
 const r=await room(s,who,{id,code,action,ply,...args},v=>({status:200,v}),(error,status=400)=>({status,v:error}),time)
 assert.equal(r.status,status,action+' '+JSON.stringify(r.v).slice(0,100))
 if(status===200){assert(!r.v.members);if(r.v.moves)ply=r.v.moves.length}
 return r.v
}
async function start(clock=9){
 time+=100
 const game=await req(a,'create',{time:clock,card:{country:'IN',avatar:'https://example.org/track',elo:6000}})
 code=game.code;id=game.id
 assert.equal(game.cards.w.elo,1522);assert.equal(game.cards.w.avatar,undefined)
 const joined=await req(b,'join',{card:{country:'DE'}})
 assert.equal(joined.cards.b.country,'DE');assert.equal(joined.cards.w.country,'IN')
 await req(c,'poll',{},403);await req(c,'move',{uci:'e2e4'},403)
 return joined
}
try{
 let v0=await start(6)
 time+=150
 v0=await req(a,'move',{uci:'e2e4',latency:800,lagUsed:{w:900}})
 assert.equal(v0.times.w,599850)
 s.transit=()=>350
 time+=130
 v0=await req(b,'move',{uci:'e7e5'})
 assert.equal(v0.times.b,599920)
 const game=s.get('rooms/'+code)
 game.lagUsed.w=992
 s.setJSON('rooms/'+code,game)
 time+=150
 v0=await req(a,'move',{uci:'g1f3'})
 assert.equal(v0.times.w,599708)
 assert.equal(v0.lagUsed.w,1000)
 await start(0)
 time+=60001
 assert.equal((await req(a,'move',{uci:'e2e4'})).reason,'Time expired')
 delete s.transit
 console.log('PASS untrusted ping ignored, both caps and flag fall')
 let joined=await start()
 const quiet=await req(a,'poll',{compact:true,rev:joined.rev})
 assert(quiet.unchanged&&!quiet.moves&&!quiet.cards)
 await req(a,'move',{uci:'e2e5'},400)
 await req(b,'move',{uci:'d7d5'},400)
 await req(a,'chat',{text:' '},400)
 await req(a,'chat',{text:'!'.repeat(241)},400)
 s.setJSON(z,{...s.get(z),access:{'chat.receive':false}})
 await req(a,'chat',{text:'blocked'},403)
 s.setJSON(z,{...s.get(z),access:{}})
 s.setJSON('club/friendships',[{a,b,block:b}])
 await req(a,'chat',{text:'blocked'},403)
 s.setJSON('club/friendships',[])
 const [m,t]=await Promise.all([req(a,'move',{uci:'e2e4'}),req(b,'chat',{text:'hi'})])
 let v=await req(a,'poll')
 assert.equal(v.moves.length,1);assert.equal(v.chat[0].text,'hi')
 await req(b,'chat',{text:'again'},429)
 await req(a,'move',{uci:'e2e4',ply:0},409)
 console.log('PASS privacy, authorization, quiet poll, validation, blocked chat, move/chat contention, rate and stale ply')
 for(let i=0;i<11;i++){time+=5000;v=await req(a,'poll');assert(!v.result)}
 assert.equal(v.away,5000);time+=4999;assert(!(await req(a,'poll')).result)
 time+=1;v=await req(a,'poll')
 assert.equal(v.result,'1-0');assert.equal(v.reason,'Disconnected for 60 seconds')
 await req(a,'rematch');time+=10;v=await req(b,'rematch')
 assert.equal(v.side,'w');assert(!v.result);assert.equal(v.cards.w.country,'DE')
 await start()
 for(let i=0;i<5;i++){time+=10000;await req(b,'poll')}
 time+=9000;await req(a,'poll');time+=11000;assert(!(await req(b,'poll')).result)
 time+=70000;assert(!(await req(a,'poll')).result);assert(!(await req(b,'poll')).result)
 await start()
 for(let i=0;i<6;i++){time+=9000;await req(b,'poll')}
 time+=6100;assert.equal((await req(a,'poll')).result,'0-1')
 await start(0)
 for(let i=0;i<5;i++){time+=11000;await req(b,'poll')}
 time+=5000;assert.equal((await req(b,'poll')).reason,'Time expired')
 console.log('PASS 59.999s grace, 60s win, colour swap, reconnect, shared outage, late return and clock precedence')
 await start(3)
 for (const [i,uci] of ['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','e1g1'].entries()){
  time+=1000;v=await req(i%2?b:a,'move',{uci})
 }
 assert(v.moves.at(-1).san==='O-O');assert.equal(v.times.w,184000)
 await start()
 for(const [i,uci] of ['e2e4','h7h6','e4e5','d7d5','e5d6'].entries())v=await req(i%2?b:a,'move',{uci})
 assert.equal(v.moves.at(-1).san,'exd6')
 await start()
 for (const [i,uci] of ['a2a4','h7h5','a4a5','h5h4','a5a6','h4h3','a6b7','h3g2','b7a8n'].entries())v=await req(i%2?b:a,'move',{uci})
 assert.match(v.moves.at(-1).san,/=N/)
 await start()
 for (const [i,uci] of ['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1','f6g8'].entries())v=await req(i%2?b:a,'move',{uci})
 assert.equal(v.result,'1/2-1/2')
 console.log('PASS increment, castling, en passant, underpromotion, threefold draw')
 await req(a,'find',{time:6,rated:true})
 const pair=await req(b,'find',{time:6,rated:true});code=pair.code;id=pair.id
 const white=pair.side==='w'?b:a,black=white===b?a:b
 s.transit=()=>50;time+=250;assert.equal((await req(white,'move',{uci:'g2g4'})).times.w,599750);await req(black,'move',{uci:'e7e5'})
 await req(white,'move',{uci:'f2f3'});v=await req(black,'move',{uci:'d8h4'})
 assert.equal(v.reason,'Checkmate');assert(v.changes.b.counted)
 await req(white,'poll');await req(black,'poll')
 assert.equal(s.get(z).ratedCount,1);assert.equal(s.get(w).ratedCount,1)
 console.log('PASS rated pairing, checkmate and exactly-once ratings')
}finally{db.close()}
