import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const p = await browser.newPage({
  viewport: { width: 1366, height: 850 },
  serviceWorkers: 'block',
})
try {
  p.on('pageerror', (e) => console.log('error', e.message))
  p.setDefaultTimeout(12000)
  await p.goto('http://localhost:' + (process.env.TEST_PORT || 4700))
  await p.locator('.playGrid').waitFor()
  await p.getByText('Game Review', { exact: true }).last().click()
  await p.getByText('Import PGN', { exact: true }).last().click()
  await p
    .getByLabel('PGN', { exact: true })
    .fill(
      '1. f3 e5 2. g4 Qh4# 0-1',
    )
  await p.locator('dialog button[type=submit]').click()
  await p.locator('.moveRow button').nth(2).click()
  await p.getByText(/Best move for White/).first().waitFor({timeout:30000})
  await p.getByText(/Best move for Black/).first().waitFor()
  const buttons=await p.getByText(/Best move for (White|Black)/).allInnerTexts()
  console.log(buttons,await p.locator('.moveRow').allInnerTexts())
  assert(buttons.some(s=>s.includes('Qh4')))
  assert((await p.locator('.moveRow button').nth(2).innerText()).includes('??'))
  await p.screenshot({path:'/dev/shm/mate13.png'})
  await p.getByText(/Best move for White/).first().click()
  await p.getByText('Show played move').first().click()
  console.log('PASS mate threat and alternative')
}finally{await browser.close()}
