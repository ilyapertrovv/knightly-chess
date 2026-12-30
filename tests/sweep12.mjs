import {chromium} from 'playwright'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
for(let width of [768,360]){
const p=await b.newPage({viewport:{width,height:880},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'})
p.on('pageerror',e=>{process.exitCode=1;console.log('ERROR',e.message)})
p.setDefaultTimeout(3500)
await p.goto('http://localhost:'+(process.env.TEST_PORT||4370))
await p.locator('.playGrid').waitFor()
await p.keyboard.press('/')
const all=await p.locator('.menuItems button').allInnerTexts()
console.log(width,all.length,all.join(','))
await p.keyboard.press('Escape')
for(let name of all){
try{
 await p.keyboard.press('/')
 await p.getByLabel('Search Knightly').fill(name)
 await p.locator('.menuItems button').getByText(name,{exact:true}).first().tap()
 await p.waitForTimeout(130)
 let state=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,(document.querySelector('dialog[open]')||document.querySelector('main'))?.innerText.slice(0,45).replaceAll('\n',' ')])
 if(state[0]>1||!state[1])process.exitCode=1;console.log(width,name,...state)
 await p.keyboard.press('Escape')
 if(await p.locator('dialog[open],.liveBoard').count()){await p.reload();await p.locator('.playGrid').waitFor()}
}catch(e){process.exitCode=1;console.log('FAIL',width,name,e.message.slice(0,80));await p.keyboard.press('Escape');await p.reload()}
}
await p.close()
}
}finally{await b.close()}
