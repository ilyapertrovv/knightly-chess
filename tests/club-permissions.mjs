import {storage} from '../ship/storage.mjs'
import {desk,identity} from '../ship/logic/desk.mjs'
import {createRelay,relay} from '../ship/logic/relay.mjs'
import {randomUUID} from 'node:crypto'
import {mkdtempSync} from 'node:fs'
import assert from 'node:assert/strict'
import {uuid} from '../ship/auth.mjs'
const {store,close}=storage(mkdtempSync('/dev/shm/club-'))
const target=randomUUID(),ownerId=randomUUID()
const get=()=>store.getWithMetadata('players/'+target)
store.setJSON('players/'+target,{elo:500,username:'Synthetic'})
const manage=(op,params={},owner=true)=>desk({u:{id:ownerId},owner,permanent:owner,store,body:{action:'manage',target,version:get().etag,reason:'QA test',op,...params},uuid,reply:()=>200,error:(msg,status=400)=>status})
try{
 const first=get().etag
 assert.equal(identity(get().data).trial,null)
 assert.equal(await manage('Adjust Elo',{amount:50},false),403)
 assert.equal(await manage('Adjust Elo',{amount:50}),200)
 assert.equal(get().data.elo,550)
 assert.equal(await manage('Adjust Elo',{amount:-10,version:first}),409)
 assert.equal(await manage('Restore Elo'),200)
 assert.equal(get().data.elo,500)
 assert.equal(await manage('Adjust Elo',{amount:-25}),200)
 assert.equal(get().data.elo,475)
 assert.equal(await manage('Gift membership',{plan:'Gold',days:7},false),403)
 assert.equal(await manage('Gift membership',{plan:'Gold',days:7}),200)
 assert.equal(identity(get().data).trial.plan,'Gold')
 assert.equal(await manage('Revoke gift'),200)
 assert.equal(identity(get().data).trial,null)
 assert.equal(get().data.log.length,5)
 console.log('Owner-only Elo increase, undo, decrease, grant, revoke, stale write and audit records passed')
 const session=await (await createRelay(store)).json()
 const send=(token,op,moves)=>relay(new Request('http://localhost/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,op,moves})}),store)
 const moves=['e2e4','e7e5','g1f3']
 assert.equal((await send(session.reader,'send',moves)).status,403)
 assert.equal((await send(session.writer,'send',moves)).status,200)
 assert.deepEqual((await (await send(session.reader,'read')).json()).moves,moves)
 assert.equal((await send(session.writer,'stop')).status,200)
 assert.equal((await send(session.reader,'read')).status,403)
 console.log('Private practice broadcast send, read, stop and permissions passed')
}finally{close()}
