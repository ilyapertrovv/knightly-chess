import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import games from '../src/masters.json' with {type:'json'}
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
 for (const width of [1366,390,320]){
 const p=await b.newPage({viewport:{width,height:width===1366?641:820},hasTouch:width<600,reducedMotion:'reduce',serviceWorkers:'block'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(13000)
 await p.goto(process.env.TEST_SITE||'http://localhost:'+(process.env.TEST_PORT||4370))
 await p.locator('.simEntry').click()
 const field=p.getByLabel('Search by player or year'),side=p.getByLabel('Play as',{exact:true}),pick=p.getByLabel('Choose master game')
 await pick.waitFor()
 assert.equal(await pick.locator('option').count(),144)
 await p.getByText('See the original moves').click()
 await field.fill('Caruana 2012')
 assert.match(await pick.locator('option:checked').innerText(),/Caruana.*2012/)
 assert.equal(await p.locator('.sim14 details[open]').count(),0)
 await field.fill('zzzz')
 assert(await p.getByText(/Play from here/).isDisabled())
 await p.getByText('Clear filters').click()
 for(const color of ['b','w']){
  await side.selectOption(color)
  assert.equal(await pick.locator('option').count(),games.filter(g=>g.fen.split(' ')[1]===color).length)
  const n=await pick.inputValue()
  await p.getByText('Shuffle',{exact:true}).click()
  assert.notEqual(await pick.inputValue(),n)
  assert.equal(games[+await pick.inputValue()].fen.split(' ')[1],color)
 }
 await field.fill('Carlsen')
 await p.waitForTimeout(250)
 const widthBoard=await p.locator('.simBoard .board').evaluate(e=>e.offsetWidth)
 assert(widthBoard>width*.35)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await p.screenshot({path:'/dev/shm/filters15-'+width+'.png',fullPage:true})
 await p.getByText(/Play from here/).click()
 await p.locator('.liveBoard').waitFor()
 assert.deepEqual(errors,[])
 console.log('PASS filters, shuffle, clearing, spoiler reset, board, start',width,widthBoard)
 await p.close()
 }
}finally{await b.close()}
