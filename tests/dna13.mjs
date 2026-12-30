import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
 for(const width of [1366,360]){
 const p=await b.newPage({viewport:{width,height:840},reducedMotion:'reduce',serviceWorkers:'block'})
 p.setDefaultTimeout(8000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://localhost:'+(process.env.TEST_PORT||4370))
 await p.locator('.playGrid').waitFor()
 await p.keyboard.press('/')
 await p.getByLabel('Search Knightly').fill('Chess DNA')
 await p.getByLabel('Search Knightly').press('Enter')
 const tracks=p.locator('.dnaTracks button')
 await tracks.first().waitFor()
 assert.equal(await tracks.count(),4)
 await p.locator('.dnaTracks').scrollIntoViewIfNeeded()
 await p.screenshot({path:'/dev/shm/dna13-'+width+'.png'})
 for(let i=0;i<4;i++){
  assert((await tracks.nth(i).innerText()).match(/(\d+) positions/)[1]>100)
  await tracks.nth(i).click()
  await p.locator('main .board .square').first().waitFor()
  assert.equal(await p.locator('main .board .square').count(),64)
  await p.goBack()
  await tracks.first().waitFor()
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 }
 await p.goForward()
 await p.getByText('Start Rush',{exact:true}).click()
 await p.getByText(/to play/).first().waitFor()
 assert.deepEqual(errors,[])
 console.log(width,'PASS DNA practice and navigation')
 await p.close()
 }
}finally{await b.close()}
