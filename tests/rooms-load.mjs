import {storage} from '../ship/storage.mjs'
import {room} from '../ship/logic/game.mjs'
import {createHash,randomUUID} from 'node:crypto'
import {mkdtempSync} from 'node:fs'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as sleep} from 'node:timers/promises'
import {createRequire} from 'node:module'
const WebSocket=createRequire(new URL('../ship/package.json',import.meta.url))('ws')
const dir=mkdtempSync('/dev/shm/players-'),origin='http://localhost:4570'
Object.assign(process.env,{LOCAL_TEST:'1',PUBLIC_ORIGIN:origin,PORT:'4570',DATA_DIR:dir})
const data=storage(dir)
function player(){
 const id=randomUUID(),key=randomUUID(),hash=createHash('sha256').update(key).digest('hex')
 data.db.prepare('INSERT INTO identities VALUES(?,?,?,0,NULL,NULL,?)').run(id,id,'-',Date.now())
 data.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash,id,Date.now()+3600000)
 data.store.setJSON('players/'+id,{username:'Player'+id.slice(0,6),elo:700})
 return {id,cookie:'knightly_local='+key}
}
const setup=(p,b)=>room(data.store,p.id,b,x=>x,m=>{throw Error(m)})
const rooms=[]
for(let i=0;i<48;i++){
 const a=player(),b=player()
 const g=await setup(a,{action:'create',time:6})
 const {id,code,rev}=await setup(b,{action:'join',code:g.code})
 rooms.push({a,b,id,code,rev})
}
data.close()
await import('../ship/server.mjs')
const connect=(p,o=origin)=>new WebSocket('ws://localhost:4570/room-stream',{origin:o,headers:{cookie:p.cookie}})
async function open(p){
 const ws=connect(p)
 await once(ws,'open')
 return ws
}
const read=(ws,g,ply=0)=>{const next=once(ws,'message',{signal:AbortSignal.timeout(7000)}).then(([m])=>JSON.parse(m));ws.send(JSON.stringify({seq:ply+1,id:g.id,rev:g.rev,code:g.code,ply}));return next}
async function move(g,p,ply,uci){
 const result=await fetch(origin+'/.netlify/functions/knightly?room',{method:'POST',headers:{origin,cookie:p.cookie,'Content-Type':'application/json'},body:JSON.stringify({action:'move',id:g.id,code:g.code,ply,uci})})
 assert.equal(result.status,200)
 return result.json()
}
try{
 for(const socket of [connect({cookie:''}),connect(rooms[0].a,'https://other.invalid')]){
  socket.on('error',()=>{})
  assert.equal(await Promise.race([new Promise(r=>socket.once('close',()=>r('denied'))),new Promise(r=>socket.once('open',()=>r('open')))]),'denied')
 }
 const outsider=await open(rooms[0].a)
 assert.equal((await read(outsider,rooms[1])).status,403)
 outsider.close()
 const other=await open(rooms[0].b)
 for(const g of rooms){g.aw=await open(g.a);g.bw=await open(g.b)}
 const start=performance.now(),second=read(other,rooms[0])
 const timings=[]
 for(const [ply,uci] of ['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6'].entries()){
  const waits=rooms.map(g=>Promise.all([read(g.aw,g,ply),read(g.bw,g,ply)]))
  await sleep(110)
  await Promise.all(rooms.map(async(g,i)=>{
    const at=performance.now()
    const [out,both]=await Promise.all([move(g,ply%2?g.b:g.a,ply,uci),waits[i]])
    timings.push(performance.now()-at)
    for(const x of both){
      assert.equal(x.status,200)
      assert(!x.data.members)
      assert.equal(x.data.moves.at(-1).uci,uci)
      assert.equal(x.data.rev,out.rev)
    }
    g.rev=out.rev
  }))
  if(!ply){const first=await second;assert.equal(first.data.moves.length,1);assert(performance.now()-start>100);other.close()}
 }
 timings.sort((a,b)=>a-b)
 console.log('PASS 48 private rooms, 96 active sockets plus second tab, session, origin and isolation. 288 writes + both reads ms', {median:Math.round(timings[144]),p95:Math.round(timings[273]),max:Math.round(timings.at(-1))})
 const g=rooms[0]
 const response=await fetch(origin+'/auth/logout',{method:'POST',headers:{origin,cookie:g.a.cookie,'Content-Type':'application/json'},body:'{}'})
 assert(response.ok)
 const closed=once(g.aw,'close')
 g.aw.send(JSON.stringify({seq:7,id:g.id,rev:g.rev,code:g.code,ply:6}))
 assert.equal((await closed)[0],1008)
 console.log('PASS logout revokes socket')
 process.exit(0)
}catch(e){console.error(e);process.exit(1)}
