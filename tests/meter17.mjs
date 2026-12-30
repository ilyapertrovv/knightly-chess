import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
for(const [width,height] of [[1366,641],[390,844],[320,680],[1120,720],[768,1024],[1119,720],[960,600],[1366,768]]){
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'})
 p.setDefaultTimeout(12000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(process.env.TEST_SITE||'http://localhost:'+(process.env.TEST_PORT||4727))
 await p.getByText('Analyze',{exact:true}).filter({visible:true}).first().click()
 const bar=p.locator('.evalBar')
 await bar.waitFor()

 await p.waitForTimeout(350)
 const measure=async()=>bar.evaluate(e=>{
 const r=n=>n.getBoundingClientRect(), a=r(e), box=e.parentNode, ranks=[...box.querySelectorAll('.rank')], z=r(box),g=r(box.parentNode)
 return [a.left,a.width,Math.min(...ranks.map(n=>r(n).left))-a.right,z.left,z.width,g.left,g.width,box.closest('main').className]
 })
 const verify=async()=>{
   const [left,w,gap]=await measure()
   console.log(width,left,w,gap)
   assert(left>=0 && gap>=4)
   assert.equal(await p.locator('.board .rank').count(),8)
 }
 await verify()
 await p.screenshot({path:'/dev/shm/meter-'+width+'.png'})
 await p.getByRole('button',{name:'Flip board'}).first().click()
 await p.waitForTimeout(400)
 await verify()
 assert.deepEqual(errors,[])
 await p.close()
}
}finally{await b.close()}
