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
  p.setDefaultTimeout(5000)
  await p.goto('http://localhost:' + (process.env.TEST_PORT || 4700))
  await p.locator('.playGrid').waitFor()
  await p.getByText('Game Review', { exact: true }).last().click()
  await p.getByText('Import PGN', { exact: true }).last().click()
  await p
    .getByLabel('PGN', { exact: true })
    .fill(
      '1. e4 e5 2. Nf3 g5 3. Nxe5 Bg7 4. Ng4 b5 5. Bxb5 Bb7 6. Nc3 Nf6 7. Nxf6+ Bxf6 8. O-O Kf8 9. d4 Bc6 10. Bxc6 Nxc6 11. e5 Bg7 12. Re1 Rb8 13. Ne4 Nb4 14. Bxg5 f6 15. exf6 d5 16. fxg7+ Kxg7 17. Bxd8 dxe4 18. Bxc7 Rbc8 19. Be5+ Kg8 20. Bxh8 Kxh8 21. Rxe4 Rxc2 22. Re8+ Kg7 23. Qg4+ Kf7 24. Qe6+ Kg7 25. Re7+ Kf8 26. Qf7# 1-0',
    )
  await p.locator('dialog button[type=submit]').click()
  await p.waitForTimeout(1800)
  console.log((await p.locator('main').innerText()).slice(-600))
  await p.locator('.recapLink').click()
  await p.waitForFunction(
    () => document.body.textContent.includes('51 of 51'),
    null,
    { timeout: 65000 },
  )
  console.log((await p.locator('dialog').innerText()).slice(0, 540))
  await p.screenshot({ path: '/dev/shm/review12.png', fullPage: true })
  assert((await p.locator('main').innerText()).split('??').length < 15)
} finally {
  await browser.close()
}
