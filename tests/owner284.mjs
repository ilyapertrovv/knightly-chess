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
Object.assign(process.env,{OWNER_GOOGLE_EMAIL:'synthetic.owner@gmail.com',GOOGLE_CLIENT_ID:aud,LOCAL_TEST:'1',PUBLIC_ORIGIN:url,PORT:'4397',DATA_DIR:mkdtempSync('/dev/shm/google-')})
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
 await p.exposeFunction('testCredential',async nonce=>new SignJWT({email_verified:true,nonce,email:i?'synthetic.other@gmail.com':'Synthetic.Owner@gmail.com'}).setSubject('synthetic-'+i).setAudience(aud).setIssuer('https://accounts.google.com').setProtectedHeader({alg:'RS256',kid:'fixture'}).setIssuedAt().setExpirationTime('3m').sign(privateKey))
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
 if(i)assert.equal(await p.locator('.planStatus').textContent(),'Free')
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

 const owner=await api(a,'session')
 assert.equal(owner.body.owner,true)
 assert.equal(owner.body.permanent,true)
 assert.equal(owner.body.trial.plan,'Diamond')
 assert.equal((await api(a,'directory')).status,200)
 assert.equal((await api(b,'directory',{owner:true,email:'synthetic.owner@gmail.com'})).status,403)
 const tools=p=>p.evaluate(async()=> (await fetch('/.netlify/functions/knightly?tools')).status)
 assert.equal(await tools(a.p),200)
 assert.equal(await tools(b.p),403)
 await call(a.p,'/auth/logout')
 assert.equal(await tools(a.p),403)
 await a.p.reload();await login(a.p);await a.p.locator('.playGrid').waitFor()
 assert.equal((await api(a,'session')).body.owner,true)
 console.log('PASS owner, Diamond, unrelated user free, denial, logout and login')
}finally{await browser.close();process.kill(process.pid,'SIGTERM')}
