import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import assert from 'node:assert/strict'
const origin='https://fixture.invalid',url='http://127.0.0.1:4464'
const proc=spawn(process.execPath,[(process.env.TEST_SHIP||'ship')+'/server.mjs'],{env:{PORT:'4464',PUBLIC_ORIGIN:origin,GOOGLE_CLIENT_ID:'fixture.apps.googleusercontent.com',DATA_DIR:mkdtempSync('/dev/shm/k-security-')},stdio:['ignore','pipe','inherit']})
try{
await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('Server startup')})])
const post=(path,body='{}',extra={})=>fetch(url+path,{method:'POST',headers:{origin,'content-type':'application/json',...extra},body})
const res=await fetch(url+'/')
assert.equal(res.status,200)
for(const [n,v] of Object.entries({'strict-transport-security':'max-age=31536000','x-frame-options':'DENY','x-content-type-options':'nosniff','referrer-policy':'strict-origin'}))assert.equal(res.headers.get(n),v)
assert.equal((await fetch(url+'/healthz')).headers.get('referrer-policy'),'no-referrer')
for(const directive of ["object-src 'none'","base-uri 'none'","frame-ancestors 'none'","form-action 'self'"])assert.ok(res.headers.get('content-security-policy').includes(directive))
assert.equal((await fetch(url+'/',{headers:{'if-none-match':res.headers.get('etag')}})).status,304)
for(const path of ['/package.json','/server.mjs','/.env','/auth.mjs','/src/app.tsx','/app.js.map','/storage.mjs'])assert.equal((await fetch(url+path)).status,404,path)
const api='/.netlify/functions/knightly'
assert.equal((await fetch(url+api+'?tools')).status,403)
assert.equal((await post(api)).status,401)
const cors=await post('/auth/me','{}',{origin:'https://other.invalid'})
assert.equal(cors.status,403)
assert.equal(cors.headers.get('access-control-allow-origin'),null)
assert.equal((await post('/auth/me','{}',{'sec-fetch-site':'cross-site'})).status,403)
for(const [b,m,status] of [['{}','text/plain',415],['{','application/json',400],['[]','application/json',400],['a'.repeat(32769),'application/json',413]])assert.equal((await post('/auth/me',b,{'content-type':m})).status,status)
const r=await post('/auth/options')
assert.equal(r.status,200)
assert.match(r.headers.get('cache-control'),/no-store/)
for(const s of ['__Host-knightly_flow=','HttpOnly','Secure','SameSite=Lax','Path=/','Max-Age=600'])assert.ok(r.headers.get('set-cookie').includes(s))
assert.equal((await post('/auth/verify')).status,401)
for(let i=2;i<40;i++)assert.equal((await post('/auth/options')).status,200)
const limit=await post('/auth/options')
assert.equal(limit.status,429);assert.equal(limit.headers.get('retry-after'),'60')
console.log('Security headers, ETags, static isolation, owner access, sessions, CORS, JSON limits, cookie flags and throttling passed')
}finally{proc.kill()}
