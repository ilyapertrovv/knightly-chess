import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try {
for(const [pieces,pieceRevision,expected] of [['marble',0,'soft'],['neo',0,'soft'],['marble',1,'marble'],['neo',1,'neo'],[undefined,0,'soft']]){
 const p=await b.newPage({viewport:{width:1366,height:728},serviceWorkers:'block'})
 await p.addInitScript(v=>localStorage.setItem('knightly-prefs',JSON.stringify(v)),{pieces,pieceRevision})
 await p.goto('http://localhost:'+(process.env.TEST_PORT||4370))
 const board=p.locator('.landing .board')
 await board.waitFor()
 await p.waitForTimeout(500)
 const n=await board.locator('svg.'+expected).count()
 console.log(pieces,pieceRevision,n,expected)
 assert.equal(n,32)
 if(expected==='marble')assert.equal(await board.locator('.soft').count(),0)
 assert(!/passkey/i.test(await p.locator('body').innerText()))
 if(!pieces){
 await board.screenshot({path:process.env.BOARD_OUTPUT||'/tmp/knightly-board.png'})
 await p.locator('.entryGoogle').first().click()
 await p.getByText(/awaiting setup/).waitFor({timeout:4000})
 assert(!/passkey/i.test(await p.locator('body').innerText()))
 }
 await p.close()
}
}finally{await b.close()}
