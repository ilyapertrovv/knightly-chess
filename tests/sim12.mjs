import {chromium} from 'playwright'
import {Chess} from 'chess.js'
import assert from 'node:assert/strict'
import games from '../src/masters.json' with {type:'json'}
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
const p=await browser.newPage({viewport:{width:1366,height:850},serviceWorkers:'block',reducedMotion:'reduce'})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(9000)
const go=async n=>{await p.keyboard.press('/');await p.getByLabel('Search Knightly').fill(n);await p.getByLabel('Search Knightly').press('Enter')}
try{
 await p.goto('http://localhost:'+(process.env.TEST_PORT||4712));await p.locator('.playGrid').waitFor()
 await go('Position Simulator')
 await p.getByText('Play from here',{exact:false}).evaluate(el=>{const r=Math.random;Math.random=()=>.55;el.click();Math.random=r})
 await p.locator('.liveBoard').waitFor()
 const current=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('knightly-current')).match)
 const m=await current()
 assert.equal(m.base,games[0].fen)
 assert.equal(m.config.mode,'rated')
 const c=new Chess(m.base)
 for(let i=0;i<3&&!c.isGameOver();i++){
  const uci=i?c.moves({verbose:true})[0].lan:games[0].answer
  for(let j of [0,2])await p.locator('.liveBoard [data-square='+uci.slice(j,j+2)+']').click()
  c.move(uci)
  await p.waitForFunction(i=>{const m=JSON.parse(localStorage.getItem('knightly-current')).match;return !!m.result||m.moves.length>=i*2+2},i,{timeout:20000})
  const now=await current()
  if(now.moves.length===i*2+2)c.move(now.moves.at(-1).uci)
  assert.equal(c.fen(),now.moves.at(-1).fen)
 }
 if(!(await current()).result){
  await p.getByRole('button',{name:'Resign',exact:true}).click()
  if(await p.locator('dialog[open]').count())await p.locator('dialog[open]').getByText('Resign',{exact:true}).click()
 }
 await p.getByRole('button',{name:'Review game',exact:true}).click()
 await p.locator('.report12').waitFor({timeout:30000})
 console.log('PASS simulator',await p.locator('.report12').innerText())
 await p.keyboard.press('Escape')
 await go('Opening Coach')
 await p.getByText(/Try this line instead|You found the top move/).waitFor({timeout:15000})
 await go('Monthly Recap')
 await p.locator('.extras12 select').waitFor()
 assert.match(await p.locator(".extras12").innerText(), /1 loss\b/)
 console.log('PASS coach + recap', (await p.locator('.extras12').innerText()).slice(0,145))
 assert.deepEqual(errors,[])
} catch(e){console.log((await p.locator('main').innerText()).slice(-380),errors);throw e}finally{await browser.close()}
