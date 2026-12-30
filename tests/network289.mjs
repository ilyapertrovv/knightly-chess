import {generateKeyPair,exportJWK,SignJWT} from 'jose'
import {mkdtempSync} from 'node:fs'
import {once} from 'node:events'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const {publicKey,privateKey}=await generateKeyPair('RS256')
const jwk={...await exportJWK(publicKey),alg:'RS256',kid:'fixture'}
const fetchNative=globalThis.fetch
globalThis.fetch=(u,o)=>String(u)==='https://www.googleapis.com/oauth2/v3/certs'?Promise.resolve(Response.json({keys:[jwk]})):fetchNative(u,o)
const url='http://localhost:4512'
const aud='fixture.apps.googleusercontent.com'
Object.assign(process.env,{GOOGLE_CLIENT_ID:aud,LOCAL_TEST:'1',PUBLIC_ORIGIN:url,PORT:'4512',DATA_DIR:mkdtempSync('/dev/shm/google-')})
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
 await p.getByPlaceholder('your_name').fill(i?'Jules':'Mira')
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
 const users=[await registration(0),await registration(1)]
 const [{p:a},{p:b}]=users
 for(const {p,subject} of users){
   await p.evaluate(({subject,white})=>{
    const key='knightly-account-'+subject+'-prefs',cfg=JSON.parse(localStorage.getItem(key)||'{}')
    const c=document.createElement('canvas');c.width=c.height=128
    const ctx=c.getContext('2d')
    ctx.fillStyle=white?'#324866':'#764738';ctx.fillRect(0,0,128,128)
    ctx.fillStyle='#fff';ctx.font='bold 75px sans-serif';ctx.fillText(white?'M':'J',34,93)
    localStorage.setItem(key,JSON.stringify({...cfg,details:{...cfg.details,Country:white?'India':'Germany'},avatar:c.toDataURL('image/jpeg')}))
   },{subject,white:p===a})
   await p.reload()
   await p.locator('.onlineChoice').click()
   await p.locator('.shareCard input').check()
 }
 const r=a.waitForResponse(r=>r.url().endsWith('?room')&&r.request().postDataJSON().action==='create')
 await a.getByText('Create room · Casual').click()
 const {code}=await (await r).json()
 await b.getByLabel('Invite code').fill(code);await b.getByText('Join room').click()
 await a.getByText('Your move',{exact:true}).waitFor()
 assert.equal(await a.locator('img.avatar').count(),2)
 assert.equal(await b.locator('.roomFlag').count(),2)
 let reject=true,done=false
 await a.route('**/knightly?room',async route=>{
  if(route.request().postDataJSON().action!=='move')return route.continue()
  await new Promise(r=>setTimeout(r,650))
  done=true
  if(reject)return route.fulfill({status:409,contentType:'application/json',body:JSON.stringify({error:'Position changed.'})})
  await route.continue()
 })
 for(const rollback of [true,false]){
  reject=rollback;done=false
  await sq(a,'e2').click()
  const start=Date.now()
  await sq(a,'e4').click()
  await sq(a,'e4').locator('.pieceWrap').waitFor()
  assert(!done)
  console.log('Local preview before simulated 650ms delay',Date.now()-start)
  if(reject){
    await sq(a,'e2').locator('.pieceWrap').waitFor()
    assert.equal(await sq(b,'e4').locator('.pieceWrap').count(),0)
    await a.waitForTimeout(1600)
  }
 }
 await b.getByText('Your move',{exact:true}).waitFor()
 await play(a,'g1f3')
 await a.locator('.queued').first().waitFor()
 await a.screenshot({path:'/dev/shm/premove289.png'})
 await a.locator('.online .segmented').getByText('Chat',{exact:true}).click()
 await a.getByLabel('Room message').fill('Good luck')
 await a.getByLabel('Room message').press('Enter')
 await a.locator('.roomChat').getByText(/Good luck/).waitFor()
 assert.equal(await a.locator('.queued').count(),2)
 await a.locator('.online .segmented').getByText('Moves',{exact:true}).click()
 await a.keyboard.press('Escape')
 assert.equal(await a.locator('.queued').count(),0)
 await play(b,'c7c5')
 await a.getByText('Your move',{exact:true}).waitFor()
 await sq(a,'d5').click({button:'right'})
 await a.screenshot({path:'/dev/shm/table289.png'})
 await a.setViewportSize({width:390,height:844})
 await a.waitForTimeout(600)
 await a.screenshot({path:'/dev/shm/phone289.png',fullPage:true})
 await a.locator('.online .segmented').getByText('Chat',{exact:true}).click()
 await a.getByText('Nice move!',{exact:true}).click()
 await a.getByLabel('Room message').press('Enter')
 await b.locator('.roomUnread').waitFor()
 await b.locator('.online .segmented').getByText('Chat',{exact:true}).click()
 await b.locator('.roomChat').getByText(/Nice move/).waitFor()
 await b.getByLabel('Room message').fill('<img src=x onerror=alert(1)>')
 await b.getByLabel('Room message').press('Enter')
 await a.locator('.roomChat').getByText(/onerror/).waitFor()
 assert.equal(await a.locator('.roomChat img').count(),0)
 assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 console.log('PASS rollback, public profile, premove cancel, unread indicator, safe text and mobile')
}catch(e){console.error(e.message.slice(0,500));for(const p of pages)if(!p.isClosed())console.log((await p.locator('body').innerText()).slice(-190));process.exitCode=1}finally{await browser.close();process.exit(process.exitCode||0)}
