import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {once} from 'node:events'
let root=process.env.OLD_PUBLIC||'/dev/shm/old283/public'
const s=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname
 res.setHeader('Cache-Control','no-store')
 if(path.startsWith('/auth/')){res.setHeader('Content-Type','application/json');return res.end('{"user":null,"clientId":null}')}
 if(!/^\/[\w.-]*$/.test(path)||path.includes('..')){res.writeHead(404);return res.end()}
 try{
 const content=readFileSync(root+(path==='/'?'/index.html':path))
 res.setHeader('Content-Type',({'js':'application/javascript','css':'text/css','json':'application/json','svg':'image/svg+xml','woff2':'font/woff2','png':'image/png'})[path.split('.').at(-1)]||'text/html')
 res.end(content)
 }catch{res.writeHead(404);res.end()}
}).listen(0,'127.0.0.1')
await once(s,'listening')
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
 const p=await b.newPage()
 p.setDefaultTimeout(20000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://127.0.0.1:'+s.address().port)
 await p.waitForFunction(()=>navigator.serviceWorker.controller!==null)
 const ready=()=>p.waitForFunction(()=>document.querySelectorAll('.board .square').length===64)
 await ready()
 await p.evaluate(()=>localStorage.setItem('qa-guest','kept'))
 const app=()=>p.evaluate(async()=>await (await fetch('/app.js')).text())
 assert.equal(await app(),readFileSync(root+'/app.js','utf8'))
 root='ship/public'
 await p.evaluate(async()=>{
  const change=new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',()=>r(true),{once:true}))
  await (await navigator.serviceWorker.ready).update()
  if(!await Promise.race([change,new Promise(r=>setTimeout(()=>r(false),14000))]))throw Error('No update')
 })
 await p.reload()
 await ready()
 assert(await app()===readFileSync(root+'/app.js','utf8'))
 assert.equal(await p.evaluate(()=>localStorage.getItem('qa-guest')),'kept')
 await p.context().setOffline(true)
 await p.reload()
 await ready()
 assert.deepEqual(errors,[])
 console.log('PASS previous cache to 2.8.17, new JS confirmed, persisted sentinel and offline board')
}finally{await b.close();s.close()}
