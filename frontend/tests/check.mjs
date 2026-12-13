import { chromium } from 'playwright-core'
import path from 'node:path'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] })
const page = await browser.newPage({
  viewport: { width: 1440, height: 960 },
  locale: 'ru-RU',
  reducedMotion: 'reduce',
})
page.setDefaultTimeout(15000)
const errors = []
page.on('pageerror', (err) => {
  errors.push(err.message)
  console.log('pageerror', err.message)
})
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200))
})
await page.route('http://localhost:4173/**', async (route) => {
  const name = new URL(route.request().url()).pathname
  const file = path.resolve('dist', name.startsWith('/assets/') ? '.' + name : 'index.html')
  if (!file.startsWith(path.resolve('dist') + path.sep) || !existsSync(file)) return route.abort()
  await route.fulfill({ path: file })
})
const click = (text) => page.getByText(text, { exact: true }).first().click()
const wait = (t) => page.getByText(t, { exact: true }).first().waitFor()
const snap = async (name) => {
  await page.waitForTimeout(550)
  console.log(
    name,
    await page.evaluate(() => [
      innerWidth,
      document.body.scrollWidth,
      document.querySelectorAll('canvas').length,
      document.querySelector('h1')?.innerText,
    ]),
  )
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
  if (process.env.SHOTS) await page.screenshot({ path: path.resolve(process.env.SHOTS, name + '.png') })
}
try {
  await page.goto(process.env.DEMO || 'http://localhost:4173/')
  await wait('Основные показатели')
  const macroHeading = page.getByRole('button', { name: 'Основные показатели' })
  const macro = page.locator('section').filter({ has: macroHeading })
  assert.equal(await macro.locator('.metric').count(), 4)
  assert.equal(await page.getByRole('heading', { name: 'Динамика показателей' }).count(), 0)
  await snap('overview')
  await macroHeading.click()
  assert(!(await macro.locator('.metric').first().isVisible()))
  await macroHeading.click()
  const palette = page.getByRole('button', { name: 'Сменить палитру' })
  const theme = page.getByRole('button', { name: 'Тёмная тема' })
  const shell = page.locator('.shell')
  assert.equal(await palette.count(), 1)
  assert.equal(await theme.getAttribute('aria-pressed'), 'false')
  await palette.click()
  assert.equal(await shell.getAttribute('data-palette'), '1')
  await theme.click()
  assert.equal(await theme.getAttribute('aria-pressed'), 'true')
  assert.equal(await shell.getAttribute('data-palette'), '1')
  await page.reload()
  await wait('Основные показатели')
  assert.equal(await shell.getAttribute('data-theme'), 'dark')
  assert.equal(await shell.getAttribute('data-palette'), '1')
  await palette.click()
  assert.equal(await shell.getAttribute('data-palette'), '2')
  await palette.click()
  assert.equal(await shell.getAttribute('data-palette'), '0')
  assert.equal(await shell.getAttribute('data-theme'), 'dark')
  await macro.getByTitle('Развернуть график').first().click()
  const expandedChart = macro.locator('dialog[open]')
  await expandedChart.locator('canvas').waitFor()
  const png = page.waitForEvent('download')
  await expandedChart.getByTitle('Скачать PNG').click()
  console.log((await png).suggestedFilename())
  await page.keyboard.press('Escape')
  const csv = page.waitForEvent('download')
  await page.getByText('CSV', { exact: true }).first().click()
  console.log((await csv).suggestedFilename())
  await page.getByText('Курсы валют', { exact: true }).scrollIntoViewIfNeeded()
  await snap('currencies')
  await click('Сгруппировать')
  await wait('Активы (X) и капитал (Y), млрд ₽')
  await page.getByPlaceholder('Название банка').fill('нетбанка')
  await wait('Нет подходящих данных')
  await page.evaluate(() => scrollTo(0, 0))
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('mobile')
  await click('Анализ')
  await wait('Корреляции')
  await snap('research-small')
  await page.setViewportSize({ width: 1366, height: 840 })
  await page.getByLabel('Коэффициент', { exact: true }).selectOption('Спирмен')
  await page.locator('.matrix button:not([disabled])').last().click()
  await page.locator('.matrix').scrollIntoViewIfNeeded()
  await snap('correlation')
  await page.locator('.tags button').first().click()
  await click('Построить исследование')
  await wait('Распределение')
  await page.locator('.tags button').first().click()
  await page.locator('.tags button').first().click()
  const input = page.getByPlaceholder('Найти показатель')
  for (const id of ['USD', 'CNY', 'EUR']) {
    await input.fill(id)
    await page.locator('.menu button').first().click()
  }
  await page.getByLabel('Периодичность').selectOption('Дни')
  await click('Построить исследование')
  await page.locator('.summary').filter({ hasText: 'Дни' }).waitFor()
  await page.getByLabel('Сдвиг', { exact: true }).selectOption('-3')
  await page.getByText('Стандартизованные ряды · лаг -3').first().waitFor()
  await click('Прогноз')
  await click('Обучить модели')
  await wait('Качество моделей')
  await snap('forecast')
  await page.getByLabel('Показатель', { exact: true }).selectOption('USD')
  await page.getByLabel('Шаг', { exact: true }).selectOption('День')
  await click('Расширенные настройки')
  await page.getByLabel('Лаги', { exact: true }).fill('5')
  await page.getByLabel('Горизонт, наблюдений').fill('30')
  await page.getByLabel('Горизонт, наблюдений').blur()
  await click('Обучить модели')
  await wait('Прогноз · Доллар США')
  await page.getByLabel('Только лучшая модель').check()
  await page.getByLabel('Диапазон', { exact: true }).selectOption('Прогноз')
  await page.getByLabel('Модель', { exact: true }).selectOption('Random Forest')
  await page.getByText('Анализ ошибок', { exact: true }).scrollIntoViewIfNeeded()
  await snap('errors')
  await page.setViewportSize({ width: 375, height: 800 })
  await snap('forecast-small')
  await theme.click()
  assert.equal(await theme.getAttribute('aria-pressed'), 'false')
  await page.goto('http://localhost:4173/?error')
  await click('Повторить')
  await wait('Основные показатели')
  assert.equal(await shell.getAttribute('data-theme'), 'light')
  assert.deepEqual(errors, [])
  console.log('OK')
} finally {
  await browser.close()
}
