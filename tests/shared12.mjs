import {generateKeyPair,exportJWK,SignJWT} from 'jose'
import {mkdtempSync} from 'node:fs'
import {once} from 'node:events'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const {publicKey,privateKey}=await generateKeyPair('RS256')
const jwk={...await exportJWK(publicKey),alg:'RS256',kid:'fixture'}
const fetchNative=globalThis.fetch
globalThis.fetch=(u,o)=>String(u)==='https://www.googleapis.com/oauth2/v3/certs'?Promise.resolve(Response.json({keys:[jwk]})):fetchNative(u,o)
const url='http://localhost:4767'
const aud='fixture.apps.googleusercontent.com'
Object.assign(process.env,{GOOGLE_CLIENT_ID:aud,LOCAL_TEST:'1',PUBLIC_ORIGIN:url,PORT:'4767',DATA_DIR:mkdtempSync('/dev/shm/google-')})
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
 for(const p of [a,b]){
  await p.keyboard.press('/')
  await p.getByLabel('Search Knightly').fill('Analysis Room')
  await p.getByLabel('Search Knightly').press('Enter')
 }
 await a.getByText('Create room',{exact:true}).click()
 const code=(await a.getByText(/Invite code ·/).innerText()).split(' · ')[1]
 assert.equal(code.length,16)
 await b.getByLabel('Analysis invite code').fill(code)
 await b.getByText('Join room',{exact:true}).click()
 await b.getByText(/Invite code ·/).waitFor()
 const square=(p,s)=>p.locator('main [data-square="'+s+'"]')
 await square(a,'e2').click();await square(a,'e4').click()
 await b.locator('[data-square=e4] .pieceWrap').first().waitFor()
 await square(b,'e7').click();await square(b,'e5').click()
 await a.locator('[data-square=e5] .pieceWrap').first().waitFor()
 await a.getByText('Undo last move').click()
 await b.locator('[data-square=e7] .pieceWrap').first().waitFor()
 console.log('PASS analysis room across browsers, invite, edits in both directions and undo')
} catch(e){console.error(e.message.slice(0,250));process.exitCode=1}finally{await browser.close();process.exit(process.exitCode||0)}
