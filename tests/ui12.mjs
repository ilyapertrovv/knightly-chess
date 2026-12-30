import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import masters from '../src/masters.json' with { type: 'json' }
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const errors = []
try {
  for (const width of [1366, 390]) {
    const p = await browser.newPage({
      viewport: { width, height: 850 },
      serviceWorkers: 'block',
      reducedMotion: 'reduce',
    })
    p.on('pageerror', (e) => {
      console.log(e.message)
      errors.push(e.message)
    })
    p.setDefaultTimeout(3800)
    await p.goto('http://localhost:' + (process.env.TEST_PORT || 4700))
    await p.locator('.playGrid').waitFor()
    const go = async (name) => {
      await p.keyboard.press('/')
      const q = p.getByLabel('Search Knightly')
      await q.fill(name)
      await p
        .locator('.menuItems button')
        .getByText(name, { exact: true })
        .first()
        .click()
      await p.waitForTimeout(190)
    }
    for (const name of [
      'Learn',
      'Puzzles',
      'Grandmaster Challenge',
      'Find the Punishment',
      'Trade or Keep',
      'Defense',
      'Patterns',
      'Puzzle Rush',
      'Custom Starting Positions',
      'Appearance',
      'Monthly Recap',
      'Analysis Room',
      'Opening Coach',
      'Play Against Yourself',
      'Position Simulator',
    ]) {
      try {
        await go(name)
        const status = await p.locator('main').last().innerText()
        const gap = await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        )
        console.log(width, name, gap, status.slice(0, 38).replaceAll('\n', ' '))
        if (gap > 1) errors.push(name + ' overflow ' + gap)
        if (
          [
            'Position Simulator',
            'Grandmaster Challenge',
            'Custom Starting Positions',
            'Puzzles',
            'Appearance',
          ].includes(name)
        )
          await p.screenshot({
            path: '/dev/shm/k12-' + width + name.split(' ')[0] + '.png',
            fullPage: true,
          })
        if (name === 'Grandmaster Challenge') {
          const move = masters[0].answer
          for (let i of [0, 2])
            await p
              .locator('main .square[data-square=' + move.slice(i, i + 2) + ']')
              .first()
              .click()
          await p.getByText('Correct', { exact: false }).first().waitFor()
          assert.equal(
            await p
              .locator(
                'main .square[data-square=' + move.slice(0, 2) + '] .pieceWrap',
              )
              .count(),
            0,
          )
        }
        if (name === 'Puzzles') {
          await p.goBack()
          await p.getByRole('heading', { name: 'Learn', exact: true }).waitFor()
          await p.goForward()
          await p
            .getByRole('heading', { name: 'Puzzles', exact: true })
            .waitFor()
        }
        if (name === 'Position Simulator') {
          await p.getByText('Play from here', { exact: false }).click()
          await p.locator('.liveBoard').waitFor()
        }
      } catch (e) {
        errors.push(name + ' ' + e.message.slice(0, 170))
        console.log(errors.at(-1))
        await p.keyboard.press('Escape')
      }
    }
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
