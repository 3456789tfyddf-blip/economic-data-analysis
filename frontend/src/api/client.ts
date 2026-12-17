export const end = '2026-11-30',
  start = '2014-01-01'
export const fmt = (n: number, p = 2) =>
  Number.isFinite(n) ? n.toLocaleString('ru-RU', { maximumFractionDigits: p }) : '—'
export const date = (s: string) => s.split('-').reverse().join('.')
export const shift = (s: string, m: number) => {
  const d = new Date(s)
  d.setUTCMonth(d.getUTCMonth() + m + 1, 0)
  return d.toISOString().slice(0, 10)
}
export const range = (m: number): Period => [m ? shift(end, -m) : start, end]
export type Period = [string, string]
export const groups = ['Макроэкономика', 'Валюты', 'Металлы']
const entries: [string, string, number, number?][] = [
  ['RATE', 'Ключевая ставка', 16],
  ['M2', 'Денежная масса М2', 126.4],
  ['LOAN', 'Кредиты', 105.8],
  ['DEP', 'Депозиты', 73.6],
  ['USD', 'Доллар США', 82.5],
  ['EUR', 'Евро', 90.1],
  ['CNY', 'Китайский юань', 12.15],
  ['GBP', 'Фунт стерлингов', 106.4],
  ['KZT', 'Тенге', 17.24, 100],
  ['KGS', 'Киргизский сом', 94.5, 100],
  ['BYN', 'Белорусский рубль', 27.3],
  ['UZS', 'Узбекский сум', 68.1, 10000],
  ['JPY', 'Японская иена', 52.1, 100],
  ['AED', 'Дирхам ОАЭ', 22.4],
  ['TRY', 'Турецкая лира', 16.4, 10],
  ['INR', 'Индийская рупия', 90, 100],
  ['Au', 'Золото', 9850],
  ['Ag', 'Серебро', 124],
  ['Pt', 'Платина', 4100],
  ['Pd', 'Палладий', 3590],
]
export const catalog = entries.map(([id, name, base, nom = 1], i) => ({
  id,
  name,
  base,
  nom,
  group: i < 4 ? 0 : i < 16 ? 1 : 2,
  unit: i === 0 ? '%' : i < 4 ? 'трлн ₽' : i < 16 ? '₽' : '₽/г',
  daily: i === 0 || i >= 4,
  short: i >= 4 && i < 16 ? id : name,
}))
export const descriptions = [
  'Ставка Банка России по основным операциям денежно-кредитной политики',
  'Наличные деньги и рублёвые средства на счетах резидентов',
  'Остаток задолженности по кредитам на отчётную дату',
  'Остаток средств на депозитах на отчётную дату',
]
export const meta = (id: string) => catalog.find((c) => c.id === id)!
export const days: string[] = [],
  months: string[] = []
for (let t = +new Date(start); t <= +new Date(end); t += 86400000) {
  const d = new Date(t),
    s = d.toISOString().slice(0, 10)
  if (d.getUTCDay() % 6) days.push(s)
  if (s === shift(s, 0)) months.push(s)
}
export const between = ([a, b]: Period, daily = false) =>
  (daily ? days : months).filter((d) => d >= a && d <= b)
function generate(i: number) {
  let seed = 807 + i * 431,
    noise = 0
  const rng = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647 - 0.5
  }
  const c = catalog[i],
    data = new Map<string, number>()
  let step = 12
  for (const [j, s] of (c.daily ? days : months).entries()) {
    const t = j / (c.daily ? 21.75 : 1),
      age = t - 155
    noise = noise * (i < 4 ? 0.73 : 0.97) + rng() * (i < 4 ? 0.025 : 0.017)
    if (j % 32 === 0) step = Math.round((12 + 5 * Math.sin(t / 7) + 2 * Math.cos(t / 3) + rng() * 2) * 2) / 2
    const factor =
      i < 4
        ? Math.exp(age * (0.009 + i * 0.00055)) * (1 + 0.022 * Math.sin(t * 1.6 + i) + noise)
        : Math.exp(age * (i >= 16 ? 0.008 : 0.003)) *
          (1 + 0.075 * Math.sin(t * 0.85 + i) + noise + 0.03 * Math.sin(t * 3 + i))
    data.set(s, i === 0 ? step : +((c.base * factor) / c.nom).toFixed(6))
  }
  if (c.daily)
    for (const d of months) {
      const last = days.findLast((s) => s <= d)!
      data.set(d, data.get(last)!)
    }
  return data
}
const series = catalog.map((_, i) => generate(i))
// Для расчётов курс хранится за единицу, номинал применяется только при выводе.
export const values = (id: string, dates: string[], display = false) => {
  const c = meta(id),
    data = series[catalog.indexOf(c)]
  return dates.map((s) => data.get(s)! * (display ? c.nom : 1))
}
export const banks = [
  'Сбербанк',
  'ВТБ',
  'Газпромбанк',
  'Альфа-Банк',
  'Совкомбанк',
  'Россельхозбанк',
  'Т-Банк',
  'МКБ',
  'Банк ДОМ.РФ',
  'Банк Санкт-Петербург',
  'Уралсиб',
  'Ак Барс',
  'МТС Банк',
  'Новикомбанк',
  'Банк Синара',
  'Ренессанс Банк',
  'ОТП Банк',
  'Центр-инвест',
  'Банк Зенит',
  'Примсоцбанк',
  'Металлинвестбанк',
  'Локо-Банк',
  'Кредит Европа Банк',
  'Экспобанк',
  'Абсолют Банк',
  'Озон Банк',
  'ВБ Банк',
  'Яндекс Банк',
  'Банк Точка',
  'Модульбанк',
]
export const metrics = ['Активы', 'Капитал', 'Прибыль']
export function bank(i: number, d: string, k: number) {
  const t = months.indexOf(d),
    size = [42000, 29500, 21500, 16500, 11800, 8900, 7600][i] ?? 6000 * Math.exp(-(i - 6) * 0.14)
  return +(
    size *
    Math.exp((t - 155) * 0.009) *
    (1 + 0.045 * Math.sin(i + t * 0.55)) *
    [1, 0.11 + 0.036 * Math.cos(i * 2 + t * 0.14), 0.014 + 0.018 * Math.sin(i + t * 0.25)][k]
  ).toFixed(2)
}
export async function mock<T>(get: () => T, ms = 430) {
  await new Promise((r) => setTimeout(r, ms))
  if (new URLSearchParams(location.search).has('error')) throw Error('Источник недоступен. Повторите запрос.')
  return get()
}
