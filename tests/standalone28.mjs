import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createReadStream} from 'node:fs'
const server=createServer((req,res)=>{if(req.url!=='/'){res.writeHead(404);return res.end()};res.writeHead(200,{'Content-Type':'text/html'});createReadStream(process.argv[2]).pipe(res)})
server.listen(4398,'127.0.0.1')
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
for(const width of [1366,390]){
 const p=await b.newPage({viewport:{width,height:844}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(40000)
 await p.goto('http://localhost:4398/');await p.context().setOffline(true)
 await p.getByText('Skip setup').click()
 await p.locator('.modeTabs button').first().waitFor()
 const btn=name=>p.getByRole('button',{name,exact:true}).first()
 await btn('Settings').click();await btn('All settings').click();await btn('Interface').click()
 const icon=()=>p.evaluate(()=>document.querySelector('link[rel="icon"]').href)
 const before=await icon()
 await p.locator('.skinPicker [data-skin=glass]').click();await btn('Save changes').click()
 assert.notEqual(await icon(),before)
 assert.equal(await p.locator('.board svg.soft').count(),32)
 await p.locator('.modeTabs button').filter({hasText:'Pass'}).first().click()
 await p.locator('.lobby .primary').click()
 await p.locator('.playing').waitFor()
 for(const sq of ['e2','e4'])await p.locator('[data-square='+sq+']').first().click()
 await p.locator('.playing .status').getByText('Black to move').waitFor()
 assert.deepEqual(errors,[])
 console.log(width,'offline file, logo change, 32 Soft Staunton pieces and move passed')
 await p.close()
}
}finally{server.close();await b.close()}
