import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
const url='http://localhost:'+(process.env.TEST_PORT||4369)
try{
 const p=await browser.newPage({viewport:{width:1366,height:800}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,130))})
 p.setDefaultTimeout(12000)
 await p.goto(url)
 await p.waitForFunction(()=>navigator.serviceWorker.controller!=null)
 const role=name=>p.getByRole('button',{name,exact:true}).first()
 await role('Settings').click()
 await role('All settings').click()
 await role('Interface').click()
 await role('Save engines').click()
 await p.getByText('Saved for offline play').waitFor({timeout:60000})
 const paths=await p.evaluate(async()=> (await (await caches.open('knightly-static-2.7.0')).keys()).map(k=>new URL(k.url).pathname))
 assert.equal(paths.length,24)
 assert.ok(!paths.some(k=>k.includes('auth')||k.includes('functions')))
 await p.context().setOffline(true)
 await p.reload()
 await p.locator('.landing .board').first().waitFor()
 const bytes=await p.evaluate(async()=> (await (await fetch('/sf19-lite.bin')).arrayBuffer()).byteLength)
 assert.ok(bytes>1000000)
 console.log('Offline board and lite engine',bytes,'bytes, cached public resources',paths.length,errors)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
