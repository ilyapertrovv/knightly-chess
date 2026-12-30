import {chromium} from 'playwright'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
const p=await b.newPage({viewport:{width:1366,height:768}})
p.setDefaultTimeout(4500)
p.on('pageerror',e=>console.log('ERROR',e.message))
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,145))})
await p.goto('http://localhost:'+(process.env.TEST_PORT||4390))
await p.locator('.landing .board').waitFor()
for(let [width,height] of [[1366,768],[390,844],[320,640],[768,1024],[1280,712]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(700)
 await p.screenshot({path:'/tmp/k28-'+width+'.png',fullPage:true})
 console.log(width,await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,...['.rail','.navWrap','.panel.homeChoices','.board'].map(sel=>{let el=document.querySelector(sel);return [el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]})]))
}
await p.getByText('Play Bots',{exact:true}).last().click()
await p.waitForTimeout(500)
await p.screenshot({path:'/tmp/k28-start.png'})
console.log((await p.locator('body').innerText()).slice(-350))
}finally{await b.close()}
