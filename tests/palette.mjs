import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
for(const width of [1366,390]){
 const p=await b.newPage({viewport:{width,height:width===390?844:768},reducedMotion:'reduce',serviceWorkers:'block'})
 p.setDefaultTimeout(6000)
 await p.goto('http://localhost:'+(process.env.TEST_PORT||4415))
 const role=name=>p.getByRole('button',{name,exact:true}).first()
 async function open(){await role('Settings').click();await role('All settings').click();await p.locator('.preferences').waitFor()}
 async function board(){return p.evaluate(()=>['light','dark'].map(k=>getComputedStyle(document.querySelector('.landing .board .square.'+k)).backgroundColor))}
 async function expected(){return p.evaluate(()=>['--pale','--tile'].map(k=>{const hex=getComputedStyle(document.body).getPropertyValue(k).trim();return 'rgb('+hex.slice(1).match(/../g).map(pair=>parseInt(pair,16)).join(', ')+')'}))}
 await open();await role('Ocean').click();await role('Save changes').click()
 const ocean=await board()
 await open();await role('Interface').click()
 const pick=k=>p.locator('.skinPicker button[data-skin="'+k+'"]').click()
 await pick('glass')
 assert.notDeepEqual(await board(),ocean)
 p.once('dialog',d=>d.accept());await role('Cancel').click()
 assert.deepEqual(await board(),ocean)
 const colors=new Set()
 for(const skin of ['glass','wood','soft','clay','bold','minimal','max','liquid','bento','space','original']){
  await open();await role('Interface').click();await pick(skin)
  const pair=await expected()
  assert.deepEqual(await board(),pair,skin+' preview')
  await role('Save changes').click()
  assert.deepEqual(await board(),pair,skin+' saved')
  if(skin==='glass'||skin==='liquid'){
   await p.reload();await p.locator('.playGrid').waitFor()
   assert.deepEqual(await board(),pair,skin+' reload')
   await p.screenshot({path:'/tmp/kn-'+skin+width+'.png',fullPage:true})
  }
  colors.add(pair.join())
 }
 assert.equal(colors.size,11)
 console.log(width,'custom override, cancel, 11 unique palettes, live preview, save and reload passed')
 await p.close()
}
}finally{await b.close()}
