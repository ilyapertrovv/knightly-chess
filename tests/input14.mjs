import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
for(const touch of [false,true]){
 const p=await browser.newPage({viewport:touch?{width:390,height:820}:{width:1366,height:641},hasTouch:touch})
 p.setDefaultTimeout(9000)
 await p.goto('http://localhost:'+(process.env.TEST_PORT||4722))
 await p.locator('.playGrid').waitFor()
 await p.getByText('Pass & Play',{exact:true}).last().click()
 await p.locator('.lobby .primary').click()
 const sq=s=>p.locator('[data-square='+s+']').first()
 const tap=s=>touch?sq(s).tap():sq(s).click()
 await p.locator('.playing').waitFor();await sq('e2').waitFor()
 await tap('e2');await tap('d2')
 assert(await sq('d2').evaluate(e=>e.classList.contains('selected')))
 await tap('d2');assert.equal(await p.locator('.square.selected').count(),0)
 await tap('e2')
 if(!touch){
  const r=await sq('e4').boundingBox()
  await p.mouse.move(r.x+r.width/2,r.y+r.height/2)
  await p.mouse.down()
  assert.equal(await sq('e2').locator('.pieceWrap').count(),1)
  await p.mouse.move(1,1);await p.mouse.up()
  assert.equal(await sq('e2').locator('.pieceWrap').count(),1)
 }
 await tap('e4')
 await sq('e4').locator('.pieceWrap').waitFor()
 if(touch){await tap('e7');await tap('e5')}else await sq('e7').dragTo(sq('e5'))
 await sq('e5').locator('.pieceWrap').waitFor()
 console.log('PASS selection, cancel and move',touch?'touch':'mouse')
 await p.close()
}
}finally{await browser.close()}
