import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 await page.goto('http://localhost:'+(process.env.TEST_PORT||4369))
 await page.locator('.landing .board').first().waitFor()
 for(const [width,height] of [[1366,768],[1920,1080],[1120,770],[820,900],[390,844],[320,668]]){
  await page.setViewportSize({width,height})
  await page.waitForTimeout(420)
  console.log(width,await page.evaluate(()=>{
   const rect=s=>document.querySelector(s)?.getBoundingClientRect()
   const rail=rect('.rail'),board=rect('.landing .board'),right=rect('.homeChoices')
   const items=[...document.querySelectorAll('body *')].filter(e=>e.clientHeight&&e.clientWidth)
   const count=fn=>new Set(items.map(e=>fn(e,getComputedStyle(e))).filter(Boolean)).size
   const result={width:document.documentElement.scrollWidth,gaps:[board.x-rail.right,right.x-board.right].map(Math.round),active:document.querySelector('[aria-current=page]')?.textContent,
   colors:count((e,s)=>e.innerText?.trim()&&s.color),radii:count((e,s)=>s.borderRadius!=='0px'&&s.borderRadius),buttons:count((e,s)=>e.tagName==='BUTTON'&&[s.backgroundColor,s.borderRadius,s.border,s.color].join('-'))}
   if(innerWidth===1366)result.samples=Object.fromEntries(items.filter(e=>e.tagName==='BUTTON').map(e=>{let s=getComputedStyle(e);return [[s.backgroundColor,s.borderRadius,s.border,s.color].join('-'),e.className||e.textContent.slice(0,9)]}))
   return result
  }))
 }
}finally{await browser.close()}
