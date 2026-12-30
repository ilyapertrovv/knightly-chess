import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {uuid} from '../ship/auth.mjs'
import {desk} from '../ship/logic/desk.mjs'
import {storage} from '../ship/storage.mjs'
import {encoding,metrics,observe} from '../ship/operations.mjs'
import {breaker} from '../ship/auth.mjs'
import {EventEmitter} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {DatabaseSync} from 'node:sqlite'
import {chromium} from 'playwright'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
const dir=mkdtempSync('/dev/shm/db11-')
const d=storage(dir)
for(let i=0;i<300;i++)d.store.setJSON('players/'+randomUUID(),{elo:1000+i})
const u={id:randomUUID()},ids=new Set()
let after,requests=0
do{
 const result=await desk({u,owner:true,store:d.store,body:{action:'directory',paged:true,after},uuid,reply:x=>x,error:msg=>{throw Error(msg)}})
 assert(result.players.length<=100)
 result.players.forEach(p=>ids.add(p.id))
 after=result.next
 requests++
}while(after)
assert.equal(ids.size,300);assert.equal(requests,3)
assert.equal([...d.store.scan('players/')].length,300)
d.db.exec("INSERT INTO identities VALUES('0','fixture',x'00',0,NULL,NULL,1); INSERT INTO sessions VALUES('fixture','0',1)")
execFileSync(process.execPath,['ship/backup.mjs'],{env:{DATA_DIR:dir}})
const copy=new DatabaseSync(dir+'/recovery.sqlite',{readOnly:true})
assert.equal(copy.prepare('SELECT count(*) n FROM records').get().n,300)
assert.equal(copy.prepare('SELECT count(*) n FROM sessions').get().n,0)
assert.equal(d.db.prepare('SELECT count(*) n FROM sessions').get().n,1)
copy.close();d.close()
let calls=0
const load=breaker(async()=>{calls++;throw Error()})
for(let i=0;i<5;i++)await assert.rejects(load())
assert.equal(calls,3)
assert.equal(encoding('br;q=0, gzip'),'gzip')
assert.equal(encoding('br;q=0.2, gzip;q=0.6'),'gzip')
assert.equal(encoding('br;q=0, gzip;q=0'),null)
for(let i=0;i<530;i++){
 const res=Object.assign(new EventEmitter(),{setHeader(){},statusCode:200,writableFinished:true})
 observe({url:'/auth/me'},res);res.emit('close')
}
assert.equal(metrics().auth.count,512)
assert.ok(metrics().auth.p95Ms>=0)
console.log('PASS recovery without sessions, range read, circuit breaker, encoding weights, bounded p95')
const url='http://localhost:4657'
const server=spawn(process.execPath,['ship/server.mjs'],{env:{...process.env,LOCAL_TEST:'1',PUBLIC_ORIGIN:url,PORT:'4657',DATA_DIR:dir}})
server.stderr.pipe(process.stderr)
let browser
try{
 await once(server.stdout,'data')
 let plain
 for(const enc of ['identity','br','gzip']){
  const r=await fetch(url+'/app.js',{headers:{'accept-encoding':enc}})
  assert.equal(r.headers.get('content-encoding'),enc==='identity'?null:enc)
  assert(r.headers.get('x-request-id'))
  const body=await r.text()
  if(!plain)plain=body
  assert(body===plain)
  console.log(enc,r.headers.get('content-length'))
 }
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 const p=await browser.newPage({serviceWorkers:'block'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(6500)
 await p.goto(url)
 await p.locator('.sideSearch').click()
 await p.getByLabel('Search Knightly').fill('Openings')
 await p.getByLabel('Search Knightly').press('Enter')
 const input=p.getByPlaceholder('Search openings, moves or ECO')
 await input.fill('Sicilian')
 await input.fill('e')
 await p.getByText(/Show more openings/).click()
 assert(await p.locator('.bookList strong').count()>16)
 await input.fill('zzxyz')
 await p.getByText(/Try “Italian”/).waitFor()
 await input.fill('Italian')
 await p.locator('.bookList strong').first().waitFor()
 assert.equal(errors.length,0)
 console.log('PASS opening search, pagination, empty state and recovery')
}finally{await browser?.close();server.kill()}
