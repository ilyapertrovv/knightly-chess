import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
try {
  for (const width of [1366,390,768]) {
    const p = await b.newPage({
      viewport: { width, height: width === 1366 ? 768 : 844 },
      serviceWorkers: 'block',
    })
    const errors=[]
    p.setDefaultTimeout(5000)
    p.on('pageerror', (e) => errors.push(e.message))
    await p.route('**/*', (r) => {
      const path = new URL(r.request().url()).pathname
      const file = 'dist/client' + (path === '/' ? '/index.html' : path)
      return existsSync(file) ? r.fulfill({ path: file }) : r.abort()
    })
    await p.goto('https://test.invalid/')

    await p.getByText('Play Bots', { exact: true }).last().waitFor()
const role=name=>p.getByRole('button',{name,exact:true}).first()
async function open(){
 await role('Settings').click()
 await role('All settings').click()
 await p.locator('.preferences').waitFor()
}
await open()
assert.equal(await p.locator('.landing .board svg.soft').count(),32)
await role('Pieces').click()
await p.getByText('Soft Staunton',{exact:true}).click()
await role('Save changes').click()
assert.equal(await p.locator('.landing .board svg.soft').count(),32)
await p.waitForTimeout(350)
await p.screenshot({path:'/tmp/soft'+width+'.png'})
for(const skin of ['bento','wood','soft','glass','clay','bold','minimal','max','liquid','space','original']){
 await open()
 await role('Interface').click()
 const btn=p.locator('.skinPicker button[data-skin="'+skin+'"]')
 await btn.click()
 await p.waitForTimeout(100)
 if(skin==='bento')await p.screenshot({path:'/tmp/picker'+width+'.png'})
 assert.equal(await btn.getAttribute('aria-pressed'),'true')
 await role('Save changes').click()
 await p.mouse.move(1,1)
 await p.waitForTimeout(260)
 assert.equal(await p.locator('body').getAttribute('data-skin'),skin==='original'?null:skin)
 const info=await p.evaluate(()=>({w:document.documentElement.scrollWidth,clipped:[...document.querySelectorAll('.homeChoices .choice')].some(el=>el.scrollWidth>el.clientWidth+3)}))
 assert(info.w<=width+1&&!info.clipped,JSON.stringify({skin,width,info}))
 if(width===1366)await p.screenshot({path:'/tmp/design-'+skin+'.png'})
 if(skin==='glass'){
 await p.reload()
 await p.locator('.playGrid').waitFor()
 assert.equal(await p.locator('body').getAttribute('data-skin'),'glass')
 assert.equal(await p.locator('.landing .board svg.soft').count(),32)
 }
}
await open()
await role('Interface').click()
await p.getByText('Liquid Glass',{exact:true}).click()
p.once('dialog',d=>d.accept())
await role('Cancel').click()
await p.locator('dialog[open]').waitFor({state:'hidden'})
assert.equal(await p.locator('body').getAttribute('data-skin'),null)
assert.deepEqual(errors,[])
console.log(width,'all skins, soft pieces, save, reload and cancel passed')
await p.close()
}
}finally{await b.close()}
