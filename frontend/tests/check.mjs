import { chromium } from 'playwright-core'
import path from 'node:path'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--disable-gpu'],
})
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
  if (process.env.SHOTS)
    await page.screenshot({
      path: path.resolve(process.env.SHOTS, name + '.png'),
    })
}
try {
  await page.goto(process.env.DEMO || 'http://localhost:4173/')
  await wait('Основные показатели')
  const macroHeading = page.getByRole('button', {
    name: 'Основные показатели',
  })
  const macro = page.locator('section').filter({ has: macroHeading })
  assert.equal(await macro.locator('.metric').count(), 4)
  const groups = page.locator('section').filter({ has: page.locator('.metric') })
  assert.equal(await groups.count(), 3)
  for (const [i, count] of [4, 12, 4].entries()) {
    const tables = groups.nth(i).locator('.content > .tableBox')
    assert.deepEqual(await tables.locator('h3').allTextContents(), [
      'Сводка за период (30.11.2025 — 30.11.2026)',
      'История по месяцам (30.11.2025 — 30.11.2026)',
    ])
    assert.equal(await tables.first().locator('tbody tr').count(), count)
    assert.equal(await tables.last().locator('th').count(), count + 1)
    assert.equal(await tables.last().locator('tbody tr').count(), 12)
    const ranges = groups.nth(i).getByTitle('Минимум — максимум')
    assert.equal(await ranges.count(), count)
    for (const range of await ranges.all()) {
      assert.ok(await range.isVisible())
      assert.match(await range.innerText(), /Мин\. .+\s+Макс\. .+/)
    }
  }
  assert.equal(await page.getByRole('heading', { name: 'Статистика и история' }).count(), 0)
  assert.equal(await page.getByRole('heading', { name: 'Динамика показателей' }).count(), 0)
  await snap('overview')
  await macroHeading.click()
  assert(!(await macro.locator('.metric').first().isVisible()))
  assert.equal(await macro.locator('.tableBox:visible').count(), 0)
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
  const sector = page
    .locator('section')
    .filter({ has: page.getByRole('button', { name: 'Банковский сектор' }) })
  assert.equal(await sector.locator('h2').count(), 1)
  assert.equal(await sector.getByLabel('Отчётная дата').count(), 0)
  assert.equal(await sector.getByPlaceholder('Название банка').count(), 0)
  const names = new Set()
  for (let i = 1; i <= 3; i++) {
    assert.equal(await sector.locator('.bank-name').count(), 10)
    for (const name of await sector.locator('.bank-name').allTextContents()) names.add(name)
    assert.equal((await sector.locator('.pager').innerText()).trim(), i + ' / 3')
    if (i < 3) await sector.getByLabel('Далее').click()
  }
  assert.equal(names.size, 30)
  const comparison = sector.locator('.bank-comparison')
  assert.equal(await comparison.locator('.chart').count(), 3)
  assert.ok((await comparison.boundingBox()).height <= page.viewportSize().height)
  const summaries = sector.locator('.notes p')
  await wait('Активы (X) и прибыль (Y), млрд ₽')
  assert.equal(await summaries.count(), 3)
  await page.getByLabel('Число групп').selectOption('4')
  await summaries.nth(3).waitFor()
  await click('Сгруппировать')
  await wait('Банки сгруппированы')
  await sector.getByRole('button', { name: 'Банковский сектор' }).click()
  assert.equal(await sector.locator('.chart:visible, .tableBox:visible').count(), 0)
  await sector.getByRole('button', { name: 'Банковский сектор' }).click()
  await page.evaluate(() => scrollTo(0, 0))
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('mobile')
  await click('Анализ')
  await wait('Корреляции')
  const headings = await page.locator('section h2').allTextContents()
  assert.equal(headings[headings.indexOf('Лаговый анализ') - 1], 'Распределение')
  const distribution = page.locator('.tableBox').filter({ hasText: 'Данные распределения' })
  assert.equal(await distribution.locator('tbody tr').count(), 12)
  await distribution.getByLabel('Далее').click()
  assert.equal(await distribution.locator('tbody tr').count(), 12)
  assert.equal(await distribution.locator('.pager').innerText(), '2 / 6')
  await distribution.getByLabel('Назад').click()
  const anomalies = page.locator('section').filter({ hasText: 'Поиск аномалий' })
  const searchMode = anomalies.getByLabel('Что искать')
  assert.equal(await anomalies.locator('.numbers b').count(), 4)
  await anomalies.getByText('1 из 60', { exact: true }).waitFor()
  await anomalies.getByText('Выше среднего', { exact: true }).waitFor()
  const threshold = anomalies.getByLabel('Порог аномальности')
  await threshold.fill('1.5')
  await anomalies.getByText(/Z.*≥ 1,5/).first().waitFor()
  assert.ok(await threshold.evaluate((el) => el === document.activeElement))
  await threshold.press('ArrowUp')
  await anomalies.getByText(/Z.*≥ 1,6/).first().waitFor()
  for (const plot of await anomalies.locator('.plot').all()) {
    await plot.hover()
    const tip = plot.locator('.detail-tooltip')
    await tip.getByText('1,6 σ', { exact: true }).waitFor()
    assert.deepEqual(await tip.locator('span').allTextContents(), ['Ключевая ставка', 'Изменение', 'Z-оценка', 'Порог'])
    assert.match(await tip.innerText(), /п\. п\./)
    assert.match(await tip.innerText(), /Аномалия|В пределах порога/)
  }
  await threshold.fill('3')
  await searchMode.selectOption({ label: 'Необычные значения' })
  await anomalies.getByText('0 из 61', { exact: true }).waitFor()
  await searchMode.selectOption({ label: 'Резкие изменения' })
  await snap('research-small')
  await page.setViewportSize({ width: 1366, height: 840 })
  const box = page.locator('.chart').filter({ hasText: 'Размах и квартили' }).locator('.plot')
  const bounds = await box.boundingBox()
  await box.hover({ position: { x: bounds.width / 2 + 15, y: bounds.height * 0.42 } })
  const quartiles = box.locator('.detail-tooltip')
  await quartiles.getByText('Медиана (50%)').waitFor()
  assert.equal(await quartiles.locator('strong').count(), 5)
  const dynamics = page.locator('section').filter({ hasText: 'Сравнение динамики' })
  for (const mode of ['Индекс 100', 'Изменение, %']) {
    await page.getByLabel('Шкала', { exact: true }).selectOption(mode)
    if (mode === 'Изменение, %') await dynamics.getByTitle('Развернуть график').first().click()
    const plot = dynamics.locator(mode === 'Индекс 100' ? '.plot' : 'dialog[open] .plot').first()
    await plot.hover()
    const tip = plot.locator('.comparison-tooltip')
    await tip.getByText(mode, { exact: true }).waitFor()
    assert.deepEqual(await tip.locator('.observation-unit').allTextContents(), ['%', 'трлн ₽', 'трлн ₽'])
    if (mode === 'Изменение, %') await page.keyboard.press('Escape')
  }
  const correlations = page.locator('section').filter({ has: page.locator('.matrix') })
  const lags = page.locator('section').filter({ hasText: 'Лаговый анализ' })
  const lagMethod = lags.getByLabel('Коэффициент', { exact: true })
  const lagRows = lags.getByLabel('Ряды для лагов')
  const lagValues = () => lags.locator('tbody').innerText()
  await lags.getByLabel('Сдвиг', { exact: true }).selectOption('2')
  async function checkLagTip(shift, mode, units) {
    const plot = lags.locator('.plot').last()
    await plot.hover()
    const tip = plot.locator('.comparison-tooltip')
    await tip.getByText('Лаг ' + (shift > 0 ? '+' : '') + shift, { exact: true }).waitFor()
    await tip.getByText(mode, { exact: true }).waitFor()
    const months = (await tip.locator('span small').allTextContents()).map((date) => {
      const [, month, year] = date.split('.').map(Number)
      return year * 12 + month
    })
    assert.equal(months[1] - months[0], shift)
    assert.equal((await tip.innerText()).match(/σ/g)?.length, 2)
    assert.deepEqual(await tip.locator('.observation-unit').allTextContents(), units)
  }
  await checkLagTip(2, 'Уровень', ['%', 'трлн ₽'])
  const before = await lagValues()
  await correlations.getByLabel('Коэффициент', { exact: true }).selectOption('Спирмен')
  await correlations.getByLabel('Ряды для корреляций').selectOption('Изменения')
  const cell = correlations.locator('.matrix button:not([disabled])').last()
  await cell.click()
  const pairTitle = (await cell.getAttribute('title')).replace(' / ', ' и ')
  await correlations.getByRole('heading', { name: pairTitle, exact: true }).waitFor()
  assert.equal(await correlations.locator('.plot canvas').count(), 1)
  assert.equal(await lagMethod.inputValue(), 'Пирсон')
  assert.equal(await lagRows.inputValue(), 'Уровни')
  assert.equal(await lags.getByLabel('Первый ряд').inputValue(), 'RATE')
  assert.equal(await lags.getByLabel('Сдвиг', { exact: true }).inputValue(), '2')
  assert.equal(await lagValues(), before)
  const matrix = await correlations.locator('.matrix').innerText()
  await lags.getByLabel('Первый ряд').selectOption('DEP')
  await lags.getByLabel('Второй ряд').selectOption('RATE')
  assert.equal(await lags.getByLabel('Сдвиг', { exact: true }).inputValue(), '0')
  const levels = await lagValues()
  await lagRows.selectOption('Изменения')
  const changes = await lagValues()
  assert.notEqual(changes, levels)
  await lags.getByLabel('Сдвиг', { exact: true }).selectOption('-1')
  await checkLagTip(-1, 'Изменение', ['трлн ₽', '%'])
  await lagMethod.selectOption('Спирмен')
  assert.notEqual(await lagValues(), changes)
  await lagMethod.selectOption('Пирсон')
  await lagRows.selectOption('Уровни')
  assert.equal(await cell.getAttribute('aria-pressed'), 'true')
  assert.equal(await correlations.locator('.matrix').innerText(), matrix)
  assert.equal(await correlations.getByLabel('Коэффициент', { exact: true }).inputValue(), 'Спирмен')
  assert.equal(await correlations.getByLabel('Ряды для корреляций').inputValue(), 'Изменения')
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
  assert.equal(await page.getByLabel('Периодичность').count(), 0)
  await click('Построить исследование')
  await page.locator('.summary').filter({ hasText: 'Месяцы' }).waitFor()
  await page.getByLabel('Сдвиг', { exact: true }).selectOption('-3')
  await page.getByText('Стандартизованные ряды · лаг -3').first().waitFor()
  assert.deepEqual(await page.locator('nav a').evaluateAll((links) => links.map((a) => a.title)), [
    'Обзор экономики', 'Исследования',
  ])
  const paletteChart = dynamics.locator('.plot canvas').first()
  await paletteChart.scrollIntoViewIfNeeded()
  const palettes = new Set()
  for (let i = 0; i < 6; i++) {
    await page.waitForFunction((canvas) => {
      const style = getComputedStyle(canvas)
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
      return ['--c0', '--c1'].every((token) => {
        const rgb = parseInt(style.getPropertyValue(token).trim().slice(1), 16)
        let matches = 0
        for (let j = 0; j < pixels.length; j += 4) {
          if (((pixels[j] << 16) | (pixels[j + 1] << 8) | pixels[j + 2]) === rgb && ++matches > 100)
            return true
        }
        return false
      })
    }, await paletteChart.elementHandle())
    palettes.add(await paletteChart.evaluate((el) => getComputedStyle(el).getPropertyValue('--c0')))
    await palette.click()
    if (i % 3 === 2) await theme.click()
  }
  assert.equal(palettes.size, 6)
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
