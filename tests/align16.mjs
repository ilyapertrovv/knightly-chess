import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
for(const [width,height] of [[1366,641],[390,844],[320,680],[1120,720],[768,1024]]){
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'})
 p.setDefaultTimeout(12000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(process.env.TEST_SITE||'http://localhost:'+(process.env.TEST_PORT||4726))
 const check=async label=>{
  const board=p.locator('main .board.labelled').first()
  await board.waitFor()
  const metrics=await board.evaluate(el=>{
   const get=s=>Array.from(el.querySelectorAll(s))
   const ranks=get('.rank'),files=get('.file')
   const r=el.getBoundingClientRect()
   const error=Math.max(...[...ranks,...files].map(n=>{
    const a=n.getBoundingClientRect(),s=n.parentElement.getBoundingClientRect()
    return n.classList.contains('rank')?Math.abs((a.top+a.bottom-s.top-s.bottom)/2):Math.abs((a.left+a.right-s.left-s.right)/2)
   }))
   return {error,rank:ranks.map(n=>n.textContent).join(''),file:files.map(n=>n.textContent).join(''),outside:ranks.every(n=>n.getBoundingClientRect().right<=r.left+.5&&n.getBoundingClientRect().left>=0)&&files.every(n=>n.getBoundingClientRect().top>=r.bottom-.5),overflow:document.documentElement.scrollWidth-innerWidth}
  })
  console.log(width,label,JSON.stringify(metrics))
  assert(metrics.error<.6&&metrics.outside&&metrics.overflow<=1)
  assert(['87654321abcdefgh','12345678hgfedcba'].includes(metrics.rank+metrics.file))
  return metrics.rank
 }
 await check('home')
 await p.getByText('Pass & Play',{exact:true}).last().click()
 await p.locator('.lobby .primary').click()
 await p.locator('.playing').waitFor()
 const before=await check('play')
 await p.getByRole('button',{name:'Flip board'}).first().click()
 assert.notEqual(await check('flip'),before)
 await p.getByRole('button',{name:'Flip board'}).first().click()
 for(const m of ['e2e4','e7e5','g1f3','b8c6'])for(const i of [0,2])await p.locator('main [data-square='+m.slice(i,i+2)+']').first().click()
 assert.equal(await p.locator('.moveRow').count(),2)
 const clock=await p.locator('.player .clock').evaluateAll(ns=>ns.map(n=>n.getBoundingClientRect().right))
 assert.equal(clock.length,2)
 assert(Math.abs(clock[0]-clock[1])<1)
 await p.screenshot({path:'/dev/shm/board16-'+width+'.png',fullPage:true})
 await p.keyboard.press('/')
 await p.getByLabel('Search Knightly').fill('Patterns')
 await p.getByLabel('Search Knightly').press('Enter')
 await p.getByText('Mixed',{exact:true}).first().click()
 await p.getByText('Pattern 7 of 150').waitFor()
 await check('patterns')
 await p.getByText('Next position',{exact:true}).click()
 await p.getByText('Pattern 8 of 150').waitFor()
 await p.screenshot({path:'/dev/shm/pattern16-'+width+'.png',fullPage:true})
 assert.deepEqual(errors,[])
 await p.close()
}
}finally{await b.close()}
