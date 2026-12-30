import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
const url='http://localhost:'+(process.env.TEST_PORT||4415)
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
let old=true
const fixture=createServer(async(req,res)=>{
 const path=req.url
 if(old&&path==='/sw.js'){
  res.setHeader('Content-Type','text/javascript')
  return res.end("self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));self.addEventListener('activate',e=>e.waitUntil(clients.claim()))")
 }
 if(old)return res.end('Old site')
 if(path==='/auth/me'){res.setHeader('content-type','application/json');return res.end(JSON.stringify({user:null}))}
 const r=await fetch(url+path)
 res.writeHead(r.status,{'content-type':r.headers.get('content-type')||'text/plain','cache-control':'no-cache'})
 res.end(Buffer.from(await r.arrayBuffer()))
})
await new Promise(resolve=>fixture.listen(0,'127.0.0.1',resolve))
try{
 const p=await b.newPage()
 p.setDefaultTimeout(14000)
 await p.goto('http://127.0.0.1:'+fixture.address().port)
 await p.evaluate(async()=>{
  localStorage.setItem('knightly-prefs',JSON.stringify({pieces:'marble',skin:'glass'}))
  await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  const c=await caches.open('knightly-static-2.7.0')
  await c.put('/app.js',new Response('old'))
  await c.put('/model.bin',new Response('saved engine'))
 })
 old=false
 await p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update()})
 await p.waitForFunction(async()=>{const c=await caches.open('knightly-static-2.7.0');return (await (await c.match('/app.js')).text()).length>10000})
 await p.reload()
 await p.locator('.landing .soft').nth(31).waitFor()
 assert.equal(await p.locator('body').getAttribute('data-skin'),'glass')
 assert.equal(await p.evaluate(async()=>await (await caches.match('/model.bin')).text()),'saved engine')
 console.log('Old worker upgrade, preferences, cached engine and board passed')
 const q=await b.newPage({serviceWorkers:'block'})
 q.setDefaultTimeout(8000)
 await q.route('**/app.js',async r=>{
  const body=readFileSync('ship/public/app.js','utf8')
  const ix=body.indexOf('Connecting to your account')
  assert(ix>0)
  await r.fulfill({contentType:'text/javascript',body:body.replace(/"Connecting to your account[^"]*"/,'(()=>{throw Error("test crash")})()')})
 },{times:1})
 await q.goto(url)
 await q.getByRole('button',{name:'Reload Knightly'}).click()
 await q.locator('.playGrid').waitFor()
 console.log('Render failure and successful recovery passed')
}finally{await b.close();fixture.closeAllConnections();fixture.close()}
