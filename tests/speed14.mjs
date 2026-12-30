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
  const t=Date.now();c.move(uci)
  await p.waitForFunction(i=>{const m=JSON.parse(localStorage.getItem('knightly-current')).match;return !!m.result||m.moves.length>=i*2+2},i,{timeout:20000})
  console.log('reply ms',Date.now()-t)
  const now=await current()
  if(now.moves.length===i*2+2)c.move(now.moves.at(-1).uci)
  assert.equal(c.fen(),now.moves.at(-1).fen)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
