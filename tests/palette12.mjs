import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
const p=await b.newPage({viewport:{width:1280,height:880},reducedMotion:'reduce',serviceWorkers:'block'})
p.setDefaultTimeout(5000)
await p.goto('http://localhost:'+(process.env.TEST_PORT||4370))
await p.locator('.playGrid').waitFor()
await p.keyboard.press('/')
await p.getByLabel('Search Knightly').fill('Appearance')
await p.getByLabel('Search Knightly').press('Enter')
for(let [n,t] of Object.entries({'Wallpaper':'Aurora','Profile frame':'Prism','Board perspective':'Perspective','Move sound':'Mechanical'}))await p.getByLabel(n,{exact:false}).first().selectOption(t)
await p.getByText('Share or import colors').click()
for(let str of ['#abcdef #eeeeee #eeeeee','#abcdef #eeeeee #113355']){
await p.getByLabel('Import palette').fill(str)
await p.getByText('Apply colors').click()
console.log(await p.locator('details [role=status]').innerText())
}
await p.reload()
const dark=p.locator('.board .square.dark').first()
await dark.waitFor()
const col=()=>dark.evaluate(n=>getComputedStyle(n).backgroundColor)
assert.equal(await col(),'rgb(17, 51, 85)')
await p.locator('.gear > button').click()
await p.locator('.quickColors [data-skin=sakura]').click()
await p.waitForTimeout(500)
const next=await col()
assert.notEqual(next,'rgb(17, 51, 85)')
await p.reload();await dark.waitFor();assert.equal(await col(),next)
console.log('PASS palette reset and reload',next)
}finally{await b.close()}
