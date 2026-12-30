import {generateKeyPair,exportJWK,SignJWT} from 'jose'
import {mkdtempSync} from 'node:fs'
import {once} from 'node:events'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const {publicKey,privateKey}=await generateKeyPair('RS256')
const jwk={...await exportJWK(publicKey),alg:'RS256',kid:'fixture'}
const fetchNative=globalThis.fetch
globalThis.fetch=(u,o)=>String(u)==='https://www.googleapis.com/oauth2/v3/certs'?Promise.resolve(Response.json({keys:[jwk]})):fetchNative(u,o)
const url='http://localhost:4514'
const aud='fixture.apps.googleusercontent.com'
Object.assign(process.env,{GOOGLE_CLIENT_ID:aud,LOCAL_TEST:'1',PUBLIC_ORIGIN:url,PORT:'4514',DATA_DIR:mkdtempSync('/dev/shm/google-')})
await import('../ship/server.mjs')
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
const pages=[]
async function login(p){
 await p.getByRole('button',{name:/Sign in/}).first().click()
 await Promise.all([p.waitForResponse(r=>r.url().endsWith('/auth/verify')&&r.ok()),p.getByText('Test Google identity').click()])
}
async function registration(i){
 const p=await browser.newPage({viewport:{width:1280,height:780}})
 pages.push(p)
 p.setDefaultTimeout(10000)
 p.on('pageerror',e=>console.log('page error',e.message.slice(0,180)))
 await p.exposeFunction('testCredential',async nonce=>new SignJWT({email_verified:true,nonce}).setSubject('synthetic-'+i).setAudience(aud).setIssuer('https://accounts.google.com').setProtectedHeader({alg:'RS256',kid:'fixture'}).setIssuedAt().setExpirationTime('3m').sign(privateKey))
 await p.route('https://accounts.google.com/gsi/client',r=>r.fulfill({contentType:'text/javascript',body:`window.google={accounts:{id:{initialize(c){this.c=c},renderButton(node){const b=document.createElement('button');b.innerText='Test Google identity';b.onclick=async()=>this.c.callback({credential:await window.testCredential(this.c.nonce)});node.append(b)}}}}`}))
 await p.goto(url)
 await login(p)
 await p.getByPlaceholder('your_name').fill('Player'+Date.now()+i)
 const button=name=>p.getByRole('button',{name,exact:true}).first()
 await button('Continue').click()
 await p.getByText('Advanced',{exact:true}).click()
 await button('Continue').click()
 await p.getByText(/Tactician ·/).click()
 await button('Start playing').click()
 await p.locator('.playGrid').waitFor()
 assert.equal(await p.locator('.planStatus').textContent(),'Free')
 await p.waitForTimeout(350)
 const me=await call(p,'/auth/me')
 assert.equal(me.status,200)
 return {p,subject:me.body.user.id}
}
const call=(p,path,body={})=>p.evaluate(async({path,body})=>{
 const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 return {status:r.status,body:await r.json()}
},{path,body})
const api=(u,action,params={})=>call(u.p,'/.netlify/functions/knightly',{action,subject:u.subject,...params})
// Real-time soak. Two independently logged-in browser contexts, server-authoritative clocks.
import {Chess} from 'chess.js'
import {setTimeout as delay} from 'node:timers/promises'
const duration=Number(process.env.SOAK_SECONDS||3300)*1000
try{
 const users=[await registration(0),await registration(1)]
 const room=async(i,action,body={})=>{
   const result=await call(users[i].p,'/.netlify/functions/knightly?room',{action,...body})
   assert.equal(result.status,200,JSON.stringify(result.body.error))
   return result.body
 }
 const start=Date.now()
 let total=0,reads=0,worst=0,games=0
 while(Date.now()-start<duration){
  const g=await room(0,'create',{time:9}),code=g.code
  let r=await room(1,'join',{code}),board=new Chess(),stop=false
  const watch=async i=>{
   let v=r
   while(!stop&&!v.result){
    const ply=v.moves?.length??v.ply
    v=await room(i,'poll',{code,id:g.id,rev:v.rev,follow:true,compact:true,ply:v.moves?.length??v.ply})
    if(v.unchanged)v.ply=ply
    assert.equal(v.away,null)
    assert.equal(v.code,code)
    assert(!v.members)
    reads++
   }
  }
  const watchers=Promise.all([watch(0),watch(1)])
  for(let ply=0;ply<110&&!r.result&&Date.now()-start<duration;ply++){
   await delay(12000)
   const legal=board.moves({verbose:true})
   const m=legal[(ply*17+games*3)%legal.length]
   board.move(m.lan)
   const t=Date.now()
   r=await room(ply%2,'move',{code,id:g.id,ply,uci:m.lan})
   assert.equal(r.moves.at(-1).fen,board.fen())
   assert.equal(r.moves.length,ply+1)
   assert(r.times.w>0&&r.times.b>0)
   worst=Math.max(worst,Date.now()-t)
   if(++total%5===0)console.log(JSON.stringify({seconds:Math.round((Date.now()-start)/1000),games,total,reads,worst,rssMB:Math.round(process.memoryUsage().rss/1048576)}))
  }
  stop=true
  if(!r.result)await room(0,'resign',{code,id:g.id,ply:r.moves.length})
  await watchers
  games++
 }
 console.log('PASS endurance',{games,total,reads,worst,seconds:(Date.now()-start)/1000})
}catch(e){console.error(e);process.exitCode=1}finally{await browser.close();process.exit(process.exitCode||0)}
