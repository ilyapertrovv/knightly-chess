import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
 for (const width of [1366,390,320]){
 const p=await b.newPage({viewport:{width,height:width===1366?768:width===390?844:620},serviceWorkers:'block'})
 p.setDefaultTimeout(5000)
 await p.goto('http://localhost:'+(process.env.TEST_PORT||4421))
 const menu=async()=>p.getByRole('button',{name:'Settings',exact:true}).first().click()
 const color=()=>p.locator('.board .square.dark').first().evaluate(e=>getComputedStyle(e).backgroundColor)
 await p.locator('.playGrid').waitFor()
 assert.equal(await p.locator('.board .square[data-square=d1] circle').count(),5)
 const first=await color()
 await menu()
 const box=await p.locator('.gearMenu').boundingBox()
 assert(box.x>=0 && box.x+box.width<=width && box.y>=0,JSON.stringify(box))
 assert.equal(await p.locator('.quickColors button').count(),15)
 await p.locator('.quickColors [data-skin=glass]').click()
 await p.waitForTimeout(500)
 const next=await color()
 assert.notEqual(first,next)
 await p.reload();await p.locator('.playGrid').waitFor()
 assert.equal(next,await color())
 await p.waitForTimeout(600)
 await p.screenshot({path:'/dev/shm/board283-'+width+'.png',fullPage:true})
 await menu();await p.waitForTimeout(300)
 await p.screenshot({path:'/dev/shm/quick283-'+width+'.png',fullPage:true})
 await p.locator('.quickColors [data-skin=liquid]').click()
 await p.waitForTimeout(500)
 assert.notEqual(await color(),next)
 console.log(width,box,first,next,await color())
 await p.close()
 }
}finally{await b.close()}
