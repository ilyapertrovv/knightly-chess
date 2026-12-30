import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import drills from '../src/drills.json' with {type:'json'}
import {readFileSync} from 'node:fs'
const retired=/guess the elo|rival scouting|bot power rankings|rival system|bot draft|chess iq|chess vision|calculation trainer/i
assert(!retired.test(readFileSync('ship/public/app.js','utf8')))
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
 const p=await b.newPage({viewport:{width:1366,height:820},reducedMotion:'reduce',serviceWorkers:'block'})
 p.setDefaultTimeout(12000)
 await p.goto('http://localhost:'+(process.env.TEST_PORT||4370))
 await p.locator('.playGrid').waitFor()
 const go=async name=>{
  await p.keyboard.press('/')
  assert(!retired.test(await p.locator('.menuItems').innerText()))
  await p.getByLabel('Search Knightly').fill(name)
  await p.locator('.menuItems button').getByText(name,{exact:true}).first().click()
  assert(!retired.test(await p.locator('main').innerText()))
 }
 for(const n of ['Learn','Puzzles','Find the Punishment'])await go(n)
 for(const [j,u] of drills[17].moves.entries()){
  if(j%2===0)continue
  for(const i of [0,2])await p.locator('main [data-square='+u.slice(i,i+2)+']').first().click()
  if(j<drills[17].moves.length-1)await p.getByText(/Your turn. Find the continuation/).waitFor()
 }
 await p.getByText(/Line complete/).waitFor()
 await p.getByText(/Next position/).click()
 await p.getByText('2 / 600',{exact:true}).waitFor()
 await p.getByText('‹ Puzzles').click()
 await p.getByRole('heading',{name:'Puzzles',exact:true}).waitFor()
 await go('Grandmaster Challenge')
 await p.getByText('Reveal solution').click()
 await p.getByText(/Next position/).click()
 await p.getByText('2 / 178',{exact:true}).waitFor()
 console.log('PASS removed features absent from bundle and menus, punishment full line, puzzle return and GM next')
}finally{await b.close()}
