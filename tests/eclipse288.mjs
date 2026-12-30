import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
for(const width of [1366,390,320]){
 const p=await b.newPage({viewport:{width,height:width===1366?650:740},hasTouch:width<600})
 p.setDefaultTimeout(4500)
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://localhost:'+(process.argv[2]||4498))
 const open=()=>p.getByRole('button',{name:'Settings',exact:true}).first().click()
 const toggle=p.getByRole('switch',{name:'Dark mode'})
 const change=async()=>width<600?toggle.tap():toggle.click()
 await open()
 const shot=async key=>{await p.waitForTimeout(850);await p.locator('.gearMenu').screenshot({path:'/dev/shm/'+key+width+'.png'})}
 await shot('dark')
 await change()
 await shot('light')
 assert(await p.locator(".orb").isVisible());assert(await toggle.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.right-15,r.top+24))}))
 assert.equal(await toggle.getAttribute('aria-checked'),'false')
 assert(await p.evaluate(()=>document.body.classList.contains('lightUI')))
 await p.reload();await open()
 assert.equal(await toggle.getAttribute('aria-checked'),'false')
 await toggle.press('Space')
 assert.equal(await toggle.getAttribute('aria-checked'),'true')
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.locator('.quickColors [data-skin=space]').click()
 await open();await change();await change()
 assert.equal(await p.locator('body').getAttribute('data-skin'),'space')
 assert.equal(await p.locator('.lens').evaluate(e=>getComputedStyle(e).transitionDuration),'0s')
 assert.deepEqual(errors,[])
 console.log('passed',width)
 await p.close()
}
}finally{await b.close()}
