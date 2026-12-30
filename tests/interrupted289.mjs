import {generateKeyPair,exportJWK,SignJWT} from 'jose'
import {mkdtempSync} from 'node:fs'
import {once} from 'node:events'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const {publicKey,privateKey}=await generateKeyPair('RS256')
const jwk={...await exportJWK(publicKey),alg:'RS256',kid:'fixture'}
const fetchNative=globalThis.fetch
globalThis.fetch=(u,o)=>String(u)==='https://www.googleapis.com/oauth2/v3/certs'?Promise.resolve(Response.json({keys:[jwk]})):fetchNative(u,o)
const url='http://localhost:4536'
const aud='fixture.apps.googleusercontent.com'
Object.assign(process.env,{GOOGLE_CLIENT_ID:aud,LOCAL_TEST:'1',PUBLIC_ORIGIN:url,PORT:'4536',DATA_DIR:mkdtempSync('/dev/shm/google-')})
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
const sq=(p,s)=>p.locator('.liveBoard [data-square="'+s+'"]')
async function play(p,m){await sq(p,m.slice(0,2)).click();await sq(p,m.slice(2)).click()}
try{
 const {p:a}=await registration(0),{p:b}=await registration(1)
 for(const p of [a,b])await p.locator('.onlineChoice').click()
 const response=a.waitForResponse(r=>r.url().endsWith('?room')&&r.request().postDataJSON().action==='create')
 await a.getByText('Create room · Casual').click()
 const {code}=await (await response).json()
 await b.getByLabel('Invite code').fill(code);await b.getByText('Join room').click()
 await a.getByText('Your move',{exact:true}).waitFor()
 let dropped=0
 await a.route('**/*?room', async route=>{
   if(route.request().postDataJSON().action==='move'&&!dropped){
     const result=await route.fetch()
     assert.equal(result.status(),200)
     dropped++
     return route.abort('connectionreset')
   }
   return route.continue()
 })
 const piece=(p,s)=>sq(p,s).locator('.pieceWrap').waitFor()
 const turn=p=>p.getByText('Your move',{exact:true}).waitFor()
 await play(a,'e2e4')
 await piece(b,'e4')
 await turn(b)
 await play(b,'e7e5')
 await piece(a,'e5')
 await turn(a)
 assert.equal(dropped,1)
 await piece(a,'e4')
 console.log('PASS lost acknowledgement and reply')
 await b.context().setOffline(true)
 await play(a,'g1f3')
 await a.waitForTimeout(2200)
 await b.context().setOffline(false)
 await piece(b,'f3')
 await turn(b)
 console.log('PASS opponent reconnect catches up')
 await b.reload()
 await b.waitForTimeout(1600)
 if(await b.locator('.onlineChoice').isVisible())await b.locator('.onlineChoice').click()
 await piece(b,'f3')
 await turn(b)
 await play(b,'b8c6')
 await piece(a,'c6')
 await turn(a)
 for (const p of [a,b]){
  const r=await call(p,'/.netlify/functions/knightly?room',{action:'poll',code})
  assert.deepEqual(r.body.moves.map(m=>m.uci),['e2e4','e7e5','g1f3','b8c6'])
  assert(!r.body.result)
 }
 console.log('PASS reload and exact move order on both players')
}catch(e){console.error(e.message.slice(0,400));for(const p of pages)console.log((await p.locator('body').innerText()).slice(-350));process.exitCode=1}finally{await browser.close();process.exit(process.exitCode||0)}
