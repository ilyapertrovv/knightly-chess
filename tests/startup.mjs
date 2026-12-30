import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
const p=await b.newPage()
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(15000)
await p.route('**/auth/me',r=>r.fulfill({status:Number(process.env.FAIL_STATUS||503),json:{error:'Unavailable'}}))
await p.goto('http://localhost:'+(process.env.TEST_PORT||4394)+'/')
await p.getByText('Connect to Knightly').waitFor()
await p.getByText('Try again',{exact:true}).click()
await p.getByText('Connect to Knightly').waitFor()
await p.getByText('Continue as guest',{exact:true}).first().click()
await p.locator('.playGrid').waitFor({state:'attached'})
assert.deepEqual(errors,[])
console.log('Startup recovery passed')
}finally{await b.close()}
