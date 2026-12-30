import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(6500)
await p.goto('http://localhost:'+(process.argv[2]||4496))
await p.getByRole('group',{name:'Chessboard'}).first().waitFor()
await p.locator('.playGrid').waitFor()
const probe=()=>p.evaluate(()=>{
const lum=c=>c.match(/[.\d]+/g).slice(0,3).reduce((sum,n,i)=>{const v=n/255;return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)},0)
const nodes=[...document.querySelectorAll('.planStatus,.ratingLink strong,.board.labelled .rank,.board.labelled .file,.playGrid b,.playGrid small,.quickStudy button')]
return nodes.filter(e=>e.offsetWidth).map(e=>{
let root=e;while(root&&getComputedStyle(root).backgroundColor==='rgba(0, 0, 0, 0)')root=root.parentElement
const st=getComputedStyle(e),bg=getComputedStyle(root),a=lum(st.color),b=lum(bg.backgroundColor)
const r=e.getBoundingClientRect()
return [e.textContent,+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2),bg.backgroundImage,st.opacity,r.left,r.top,bg.backgroundColor]
})
})
let low=100
for(const skin of ['','space','wood','soft','clay','minimal','max','glass','liquid','bold','bento']){
 await p.evaluate(s=>{if(s)document.body.dataset.skin=s;else delete document.body.dataset.skin},skin)
 await p.waitForTimeout(320)
 let rows=await probe()
 if(!skin)console.log(rows.filter((r,i)=>i===0||i===1||i>16))
 const bad=rows.filter(r=>r[1]<4.5||r[2]!=='none'||r[3]!=='1'||!r[6].startsWith('rgb('))
 if(bad.length)console.log(skin,bad.slice(0,3))
 assert.equal(rows.length,28);assert.equal(bad.length,0)
 low=Math.min(low,...rows.map(r=>r[1]))
 if(!skin||skin==='space')await p.screenshot({path:'/dev/shm/desktop287'+skin+'.png'})
}
console.log('min',low)
await p.evaluate(()=>{delete document.body.dataset.skin;localStorage.setItem('knightly-prefs',JSON.stringify({name:'Ilya',details:{Username:'ilya'},homeOrder:['Play Coach','Play Online','Play Bots','Pass & Play']}))})
await p.reload()
await p.locator('.playGrid').waitFor()
console.log(await p.locator('.sideUser').textContent(),await p.locator('.choice b').allTextContents())
assert.equal((await p.locator('.sideUser').textContent()).trim(),'Ilya')
assert.equal(await p.locator('.choice b').first().innerText(),'Coach Mode')
await p.locator('.choice').first().click();await p.locator('.coachPick').waitFor()
await p.evaluate(()=>localStorage.setItem('knightly-prefs',JSON.stringify({name:'Ilya',details:{Username:'knight'}})))
await p.reload();await p.locator('.playGrid').waitFor()
assert((await p.locator('.sideUser').textContent()).includes('@knight'))
for(const width of [390,320]){
 await p.setViewportSize({width,height:920});await p.waitForTimeout(400)
 await p.screenshot({path:'/dev/shm/mobile287'+width+'.png'})
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
}
assert.deepEqual(errors,[])
console.log('PASS contrast, group, coach migration, routing, profiles and mobile')
}finally{await browser.close()}
