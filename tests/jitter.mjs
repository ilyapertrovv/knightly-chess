import {generateKeyPair,exportJWK,SignJWT} from 'jose'
import {mkdtempSync} from 'node:fs'
import {once} from 'node:events'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const {publicKey,privateKey}=await generateKeyPair('RS256')
const jwk={...await exportJWK(publicKey),alg:'RS256',kid:'fixture'}
const fetchNative=globalThis.fetch
globalThis.fetch=(u,o)=>String(u)==='https://www.googleapis.com/oauth2/v3/certs'?Promise.resolve(Response.json({keys:[jwk]})):fetchNative(u,o)
const url='http://localhost:4578'
const aud='fixture.apps.googleusercontent.com'
Object.assign(process.env,{GOOGLE_CLIENT_ID:aud,LOCAL_TEST:'1',PUBLIC_ORIGIN:url,PORT:'4578',DATA_DIR:mkdtempSync('/dev/shm/google-')})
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
 if(process.env.FALLBACK)await p.routeWebSocket('**/room-stream',ws=>ws.close())
 else await p.routeWebSocket('**/room-stream',ws=>{
   const upstream=ws.connectToServer()
   let count=0
   upstream.onMessage(msg=>setTimeout(()=>{try{ws.send(msg)}catch{}},[20,90,170,45][count++%4]))
 })
 await p.addInitScript(()=>{
  window.localTimes=[]
  let time=0,square
  document.addEventListener('pointerdown',e=>{
   const target=e.target.closest('[data-square]')
   if(!target||target.querySelector('.pieceWrap'))return
   time=performance.now()
   square=target
  },true)
  new MutationObserver(()=>{
   if(time&&square?.querySelector('.pieceWrap')){
     window.localTimes.push(performance.now()-time)
     time=0
   }
  }).observe(document,{subtree:true,childList:true})
 })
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
 let list=[]
 if(!process.env.FALLBACK)for(const p of [a,b])await p.waitForFunction(()=>document.querySelector('.roomPing')?.title.includes('WebSocket'),null,{timeout:9000})
 for(const [i,m] of ['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6'].entries()){
  const [p,q]=i%2?[b,a]:[a,b]
  await sq(p,m.slice(0,2)).click()
  const end=q.waitForFunction(s=>document.querySelector('.liveBoard [data-square="'+s+'"] .pieceWrap')?Date.now():false,m.slice(2),{timeout:5000})
  const start=Date.now()
  await sq(p,m.slice(2)).click()
  list.push((await (await end).jsonValue())-start)
  await q.getByText('Your move',{exact:true}).waitFor()
 }
 console.log('Opponent board ms',list)
 const local=(await Promise.all([a,b].map(p=>p.evaluate(()=>window.localTimes)))).flat()
 console.log('Local pointer-down to piece DOM',local.map(x=>Math.round(x)))
 assert.equal(local.length,6)
 if(process.env.FALLBACK)assert((await a.locator('.roomPing').getAttribute('title')).includes('HTTP'))
 if(process.env.BASELINE!=='1'){
  await sq(b,'e5').click({button:'right'})
  assert(await sq(b,'e5').evaluate(e=>e.style.backgroundColor.includes('rgba')))
  await play(b,'f8c5')
  await b.locator('.square.queued').first().waitFor()
  await play(a,'d2d3')
  await a.locator('[data-square="c5"] .pieceWrap').first().waitFor()
  for(const p of [a,b])await p.locator('.online .segmented').getByText('Chat',{exact:true}).click()
  await a.getByLabel('Room message').fill('Good luck!')
  await a.getByLabel('Room message').press('Enter')
  await b.locator('.roomChat').getByText(/Good luck/).waitFor()
  console.log('PASS annotations, premove and chat')
  await b.screenshot({path:'/dev/shm/online289.png'})
 }
}catch(e){console.error(e.message.slice(0,600));for(const p of pages)console.log((await p.locator('body').innerText()).slice(-285));process.exitCode=1}finally{await browser.close();process.exit(process.exitCode||0)}
