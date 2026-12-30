import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
const p=await b.newPage({viewport:{width:1366,height:800}})
p.setDefaultTimeout(7000)
const role=name=>p.getByRole('button',{name,exact:true}).first()
const open=async()=>{await role('Settings').click();await role('All settings').click();await role('Interface').click()}
try{
 await p.goto('http://localhost:'+(process.env.TEST_PORT||4370))
 await role('Notifications').click()
 await role('Mark all read').click()
 assert.equal(await p.locator('.updateItem strong').count(),0)
 await role('Dismiss update').click()
 await p.keyboard.press('Escape')
 await open()
 await role('Move Play Bots up').click()
 await role('Save changes').click()
 await p.reload()
 const first=p.locator('.playGrid .choice').first()
 assert.match(await first.innerText(),/Play Bots/)
 await open()
 await role('Reset order').click()
 await role('Save changes').click()
 assert.match(await first.innerText(),/Play Online/)
 console.log('Notifications, dashboard save/reload and reset passed')
}finally{await b.close()}
