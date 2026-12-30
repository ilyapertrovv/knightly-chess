import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
const p=await b.newPage()
await p.goto('http://localhost:'+process.argv[2])
await p.locator('.playGrid').waitFor()
await p.waitForTimeout(700)
const stats=()=>p.evaluate(()=>{
const $=s=>[...document.querySelectorAll(s)].filter(e=>e.offsetWidth)
const set=fn=>[...new Set($('button').map(e=>fn(getComputedStyle(e))))]
return {buttons:set(s=>[s.backgroundColor,s.borderRadius,s.color,s.borderTopWidth].join('/')),text:[...new Set($('*').filter(e=>[...e.childNodes].some(t=>t.nodeType===3&&t.textContent.trim())).map(e=>getComputedStyle(e).color))],radii:[...new Set($('*').map(e=>getComputedStyle(e).borderRadius))],icons:$('.headerActions .icon').map(e=>[e.title,e.offsetWidth,e.offsetHeight]),x:$('.choice b').map(e=>e.getBoundingClientRect().left)}
})
await p.emulateMedia({reducedMotion:'reduce'})
try{
for (const [width,height] of [[1440,900],[1366,650],[1024,768],[390,844],[320,640]]){
 await p.setViewportSize({width,height})
 await p.waitForTimeout(350)
 const s=await stats()
 console.log(width,s.buttons.length,s.text.length,s.radii.length,s.icons,await p.evaluate(()=>{const e=document.querySelector('.rail');return [document.body.scrollWidth,e.scrollHeight,e.clientHeight]}))
 if(width===1440){assert(s.buttons.length<=5);assert(s.radii.length<=6);assert(s.text.length<12);assert(s.icons.every(i=>i[1]>=44&&i[2]>=44))}
 await p.screenshot({path:'/dev/shm/audit'+width+'.png'})
 if(width>=1120)for(const skin of ['wood','soft','glass','clay','bold','minimal','max','liquid','space']){
 await p.evaluate(s=>document.body.dataset.skin=s,skin)
 const x=(await stats()).x
 assert(Math.max(...x)-Math.min(...x)<1,skin+' '+x)
 }
 await p.evaluate(()=>delete document.body.dataset.skin)
}
}finally{await b.close()}
