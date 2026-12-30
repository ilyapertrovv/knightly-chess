import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
for(const [width,height] of [[1280,712],[390,844],[320,640],[768,1024],[1366,768]]){
 const p=await b.newPage({viewport:{width,height}})
 p.setDefaultTimeout(6000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://localhost:'+(process.env.TEST_PORT||4391))
 await p.getByText('Play Bots',{exact:true}).last().click()
 const start=p.locator('.setupForm .primary').last()
 await start.waitFor()
 await p.waitForTimeout(450)
 const box=await start.boundingBox()
 if(width>=1120)assert(box.y+box.height<=height,JSON.stringify(box))
 await p.locator('.modeTabs button').filter({hasText:'Pass'}).first().click()
 await p.locator('.lobby .primary').click()
 await p.locator('.playing').waitFor()
 await p.waitForTimeout(500)
 for(const sq of ['e2','e4'])await p.locator('[data-square='+sq+']').first().click()
 await p.waitForTimeout(500)
 await p.screenshot({path:'/dev/shm/playing'+width+'.png',fullPage:true})
 const check=await p.evaluate(()=>{let a=document.querySelector('.playing .actions'),c=document.querySelector('.clock.running'),s=document.querySelector('.playing .status');return {labels:s.innerText,ww:document.documentElement.scrollWidth,actions:[...a.querySelectorAll('button')].map(b=>[b.innerText,Math.floor(b.getBoundingClientRect().y),b.scrollWidth-b.clientWidth]),clock:c?[getComputedStyle(c).color,getComputedStyle(c).backgroundColor]:null}})
 console.log(width,JSON.stringify(check),errors)
 assert.equal(errors.length,0)
 assert(check.ww<=width)
 assert(!check.labels.match(/to move.*to move/s))
 await p.close()
}
}finally{await b.close()}
