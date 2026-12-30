import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {storage} from '../ship/storage.mjs'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
const dir=mkdtempSync('/dev/shm/knight-crash-')
const port=4381, url='http://localhost:'+port
let proc
async function start(){
 proc=spawn(process.execPath,['ship/server.mjs'],{env:{...process.env,PORT:port,LOCAL_TEST:'1',PUBLIC_ORIGIN:url,DATA_DIR:dir},stdio:['ignore','pipe','inherit']})
 await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('early shutdown')})])
 assert.equal((await (await fetch(url+'/healthz')).json()).ok,true)
}
async function stop(sig){
 const exit=once(proc,'exit');proc.kill(sig);await exit
}
try{
 await start()
 const {db,store,transaction,backup,close}=storage(dir)
 const id=randomUUID()
 transaction(()=>{for(let i=0;i<10000;i++)store.setJSON('test/'+i,{i})})
 const st='SELECT data,tag FROM records WHERE k=?'
 const q=db.prepare(st)
 console.log(db.prepare('EXPLAIN QUERY PLAN '+st).all('test/9')[0].detail)
 let now=performance.now()
 for(let i=0;i<10000;i++)assert.equal(JSON.parse(q.get('test/'+i).data).i,i)
 console.log('10000 local indexed reads incl JSON and checks, ms',Math.round(performance.now()-now))
 let version
 for(let i=0;i<30;i++)version=backup(id,version,{guide:String(i)}).version
 assert.equal(db.prepare('SELECT count(*) AS n FROM snapshots WHERE uid=?').get(id).n,5)
 const page=await fetch(url+'/')
 assert.equal(page.status,200)
 assert.equal(page.headers.get('X-Frame-Options'),'DENY')
 assert(page.headers.get('Content-Security-Policy').includes("object-src 'none'"))
 assert.equal((await fetch(url+'/',{headers:{'If-None-Match':page.headers.get('ETag')}})).status,304)
 const check=async(origin,type='application/json',route='/auth/me',data={})=>fetch(url+route,{method:'POST',headers:{origin,'content-type':type},body:JSON.stringify(data)})
 assert.equal((await check(url)).status,200)
 assert.equal((await check('https://example.org')).status,403)
 assert.equal((await check(url,'text/plain')).status,415)
 assert.equal((await check(url,'application/json','/.netlify/functions/knightly')).status,401)
 for(let i=0;i<41;i++){
   const r=await check(url,'application/json','/auth/options',{kind:'login'})
   assert.equal(r.status,i===40?429:200); await r.text()
 }
 console.log('ETag, headers, cross-origin, validation, session and auth limits passed')
 close()
 const times=[]
 for(let round=0;round<3;round++){
   const begin=performance.now()
   await stop('SIGKILL')
   await start()
   const checkDb=storage(dir)
   assert.equal(checkDb.store.get('backup/'+id).data.guide,'29')
   assert.equal(checkDb.db.prepare('pragma integrity_check').get().integrity_check,'ok')
   checkDb.close()
   times.push(Math.round(performance.now()-begin))
 }
 console.log('3 restart to healthy and readback times ms',times)
 const worker=spawn(process.execPath,['--input-type=module','-e',`import {storage} from './ship/storage.mjs';const {db,store}=storage(process.env.DATA_DIR);store.setJSON('durable',{ok:true});db.exec('BEGIN IMMEDIATE');store.setJSON('partial',{ok:true});console.log('ready');setInterval(()=>{},2000)`],{env:{...process.env,DATA_DIR:dir}})
 await once(worker.stdout,'data');const done=once(worker,'exit');worker.kill('SIGKILL');await done
 const reopened=storage(dir)
 assert.equal(reopened.store.get('partial'),null)
 assert.equal(reopened.store.get('durable').ok,true)
 reopened.close()
 console.log('Committed row survived, interrupted write rolled back')
}finally{if(proc?.exitCode===null&&proc?.signalCode===null)await stop('SIGTERM')}
