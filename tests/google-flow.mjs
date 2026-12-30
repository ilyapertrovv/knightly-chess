import {generateKeyPair,exportJWK,SignJWT} from 'jose'
import {mkdtempSync} from 'node:fs'
import {once} from 'node:events'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const {publicKey,privateKey}=await generateKeyPair('RS256')
const jwk={...await exportJWK(publicKey),alg:'RS256',kid:'fixture'}
const fetchNative=globalThis.fetch
globalThis.fetch=(u,o)=>String(u)==='https://www.googleapis.com/oauth2/v3/certs'?Promise.resolve(Response.json({keys:[jwk]})):fetchNative(u,o)
const url='http://localhost:4397'
const aud='fixture.apps.googleusercontent.com'
Object.assign(process.env,{GOOGLE_CLIENT_ID:aud,LOCAL_TEST:'1',PUBLIC_ORIGIN:url,PORT:'4397',DATA_DIR:mkdtempSync('/dev/shm/google-')})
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
try{
 const a=await registration(0),b=await registration(1)
 console.log('Two test Google identities registered, profiles created, free plans')
 assert.notEqual(a.subject,b.subject)
 assert.equal((await api(a,'directory')).status,403)
 assert.equal((await api(a,'load',{subject:b.subject})).status,403)
 const loaded=await api(a,'load')
 let version=loaded.body.version
 for(let i=0;i<6;i++){
  const saved=await api(a,'save',{version,data:{guide:String(i%3)}})
  assert.equal(saved.status,200)
  assert.equal((await api(a,'save',{version,data:{guide:'2'}})).status,409)
  version=saved.body.version
 }
 const history=await api(a,'versions')
 assert.equal(history.body.versions.length,5)
 assert.equal((await api(b,'load',{tag:version})).status,404)
 assert.equal((await api(a,'load',{tag:version})).body.data.guide,'2')
 console.log('Owner access, own data, stale save conflict and 5 snapshots OK')
 const room=(u,action,args={})=>call(u.p,'/.netlify/functions/knightly?room',{action,...args})
 const game=await room(a,'create',{time:3,side:'w'})
 assert.equal(game.status,200)
 assert(game.body.code)
 const joined=await room(b,'join',{code:game.body.code})
 assert.equal(joined.status,200)
 const code=game.body.code
 const sequence=['f2f3','e7e5','g2g4','d8h4']
 for(const [i,uci] of sequence.entries()){
  const result=await room(i%2?b:a,'move',{code,uci,id:game.body.id,ply:i})
  assert.equal(result.status,200)
  assert.equal(result.body.moves.length,i+1)
  const view=await room(i%2?a:b,'poll',{code})
  assert.equal(view.body.moves.at(-1).uci,uci)
  assert(!('members' in view.body))
  if(i===3)assert.equal(view.body.reason,'Checkmate')
 }
 console.log('Two-player room created, joined and synchronized through checkmate')
 await call(a.p,'/auth/logout')
 assert.equal((await api(a,'session')).status,401)
 await a.p.reload()
 await login(a.p)
 await a.p.locator('.clubStrip').waitFor()
 await a.p.locator('.playGrid').waitFor()
 assert.equal((await call(a.p,'/auth/me')).body.user.id,a.subject)
 console.log('Logout and test Google reauthentication OK')
}catch(e){
 for(const p of pages)console.log((await p.locator('body').innerText()).slice(-350))
 throw e
}finally{await browser.close();process.kill(process.pid,"SIGTERM")}
