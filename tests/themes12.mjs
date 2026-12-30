import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
for(const width of [1366,390]){
 const p=await browser.newPage({viewport:{width,height:820},reducedMotion:'reduce',serviceWorkers:'block'})
 p.setDefaultTimeout(7000)
 const errs=[]
 p.on('pageerror',e=>errs.push(e.message))
 await p.goto('http://localhost:'+(process.env.TEST_PORT||4712))
 await p.locator('.playGrid').waitFor()
 const menu=()=>p.locator('.gear > button').click()
 await menu()
 const all=await p.locator('.quickColors button').evaluateAll(btn=>btn.map(b=>b.dataset.skin))
 assert.equal(all.length,15)
 const cache=[]
 for(const [i,k] of all.entries()){
  if(i&&!(await p.locator(".quickColors").count()))await menu()
  await p.locator('.quickColors [data-skin="'+k+'"]').click()
  await p.waitForTimeout(420)
  const result=await p.evaluate(()=>{
   const root=getComputedStyle(document.body)
   const el=document.createElement('span')
   el.style.color=root.getPropertyValue('--tile');document.body.append(el)
   const expected=getComputedStyle(el).color;el.remove()
   return {expected,actual:getComputedStyle(document.querySelector('.board .square.dark')).backgroundColor,brand:root.getPropertyValue('--brand'),overflow:document.documentElement.scrollWidth-innerWidth}
  })
  console.log(width,k,result.actual,result.brand)
  assert.equal(await p.locator(".flyout:visible").count(),0)
  assert.equal(result.actual,result.expected)
  assert(result.overflow<2)
  cache.push(result.actual)
  if(['ocean','obsidian12','sakura','eclipse12'].includes(k))await p.screenshot({path:'/dev/shm/'+k+'-'+width+'.png'})
 }
 assert(new Set(cache).size>=13)
 assert.deepEqual(errs,[])
 await p.close()
}
}finally{await browser.close()}
