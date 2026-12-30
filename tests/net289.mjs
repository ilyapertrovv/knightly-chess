import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const base='/dev/shm/local2810/public'
const remote=process.env.CHECK_PUBLIC
const url=remote||'http://localhost:4521/'
const s=remote?null:createServer((req,res)=>{
 const path=new URL(req.url,url).pathname
 if(path==='/.netlify/identity/settings'){res.setHeader('Content-Type','application/json');res.end('{"external":{"google":true}}');return}
 if(path.includes('..')||path.startsWith('/.')){res.writeHead(404);res.end();return}
 try{
 const data=readFileSync(base+(path==='/'?'/index.html':path))
 const mime={css:'text/css',html:'text/html',js:'application/javascript',svg:'image/svg+xml',json:'application/json',woff2:'font/woff2'}
 res.setHeader('Content-Type',mime[path.split('.').pop()]||(path==='/'?'text/html':'application/octet-stream'))
 res.setHeader('Content-Security-Policy',readFileSync(base+'/_headers','utf8').split('Content-Security-Policy: ')[1].trim())
 res.end(data)
 }catch{res.writeHead(404);res.end()}
}).listen(4521)
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
 for(const width of [1366,390]){
 const p=await browser.newPage({viewport:{width,height:844}})
 p.setDefaultTimeout(10000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,140))})
 await p.goto(url)
 await p.locator('.square').first().waitFor({state:'attached'})
 console.log((await p.locator("body").innerText()).slice(0,270));if(width===1366)await p.getByRole("button",{name:/Sign in/}).first().click();if(width===1366)await p.getByText("Continue with Google",{exact:true}).first().waitFor({state:"attached"})
 console.log(width,(await p.locator('body').innerText()).slice(-280))
 assert(!/passkey/i.test(await p.locator('body').innerText()))
 assert.equal(await p.locator('.square').count(),64)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller)
 assert.equal(await p.evaluate(async()=>(await (await fetch('/version.json')).json()).version),'2.8.17')
 await p.context().setOffline(true)
 await p.reload()
 await p.locator('.square').first().waitFor({state:'attached'})
 assert.equal(await p.locator('.square').count(),64)
 assert.deepEqual(errors,[])
 console.log('PASS loaded and reloaded offline',width)
 await p.close()
 }
}finally{await browser.close();s?.close()}
