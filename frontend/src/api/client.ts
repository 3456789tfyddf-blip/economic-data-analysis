import type {
  Anomalies,
  Banks,
  BankSeries,
  Clusters,
  Comparison,
  Correlation,
  DistributionResult,
  Indicator,
  Lags,
  Overview,
  Settings,
} from './types'

export type Period = [string, string]
export const start = '2014-01-01'
const today = new Date()
export const end = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export const fmt = (n: number | null, p = 2) =>
  n != null && Number.isFinite(n) ? n.toLocaleString('ru-RU', { maximumFractionDigits: p }) : '—'
export const date = (s: string) => s.split('-').reverse().join('.')
export const monthEnd = (month: string) => {
  const [year, number] = month.split('-').map(Number)
  return new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10)
}
export function range(months: number): Period {
  if (!months) return [start, end]
  const d = new Date(end)
  const day = d.getUTCDate()
  d.setUTCMonth(d.getUTCMonth() - months + 1, 0)
  d.setUTCDate(Math.min(day, d.getUTCDate()))
  return [d.toISOString().slice(0, 10), end]
}

export const groups = ['Макроэкономика', 'Валюты', 'Металлы']
export const descriptions = [
  'Ставка Банка России по основным операциям денежно-кредитной политики',
  'Наличные деньги и рублёвые средства на счетах резидентов',
  'Остаток задолженности по кредитам на отчётную дату',
  'Остаток средств на депозитах на отчётную дату',
]

// Один вызов отправляет один запрос. Повтор после ошибки выполняется по кнопке.
async function request<T>(path: string, signal: AbortSignal, body?: object): Promise<T> {
  const response = await fetch('/api/' + path, {
    signal,
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  }).catch((error) => {
    if (signal.aborted) throw error
    throw Error('Нет связи с сервером. Проверьте подключение и повторите запрос.')
  })
  const json = await response.json().catch(() => null)
  if (!response.ok || !json) {
    if (typeof json?.detail === 'string') throw Error(json.detail)
    if (response.status === 422) throw Error('Проверьте даты и параметры расчёта.')
    throw Error('Сервер не смог загрузить данные. Повторите запрос.')
  }
  return json
}

const bounds = ([start, end]: Period) => ({ start, end })
const query = (period: Period) => new URLSearchParams(bounds(period))

// Обзор экономики. Период передаём в строке запроса.
export const getMacro = (period: Period, signal: AbortSignal) =>
  request<Overview>('macro?' + query(period), signal)
export const getCurrencies = (period: Period, signal: AbortSignal) =>
  request<Overview>('currencies?' + query(period), signal)
export const getMetals = (period: Period, signal: AbortSignal) =>
  request<Overview>('metals?' + query(period), signal)

// Банки. Каждый регистрационный номер передаём отдельным параметром ids.
export const getBanks = (period: Period, signal: AbortSignal) =>
  request<Banks>('banks?' + query(period), signal)
export function getBankSeries(period: Period, ids: string[], signal: AbortSignal) {
  const params = query(period)
  ids.forEach((id) => params.append('ids', id))
  return request<BankSeries>('banks/series?' + params, signal)
}
export const getBankClusters = (period: Period, k: number, signal: AbortSignal) =>
  request<Clusters>('banks/cluster', signal, { ...bounds(period), k })

// Исследования. У каждого расчёта собственный набор параметров.
export const getIndicators = (signal: AbortSignal) => request<{ data: Indicator[] }>('indicators', signal)
export const getComparison = (period: Period, codes: string[], signal: AbortSignal) =>
  request<Comparison>('research/comparison', signal, { ...bounds(period), codes })
export const getCorrelation = (period: Period, codes: string[], settings: Settings, signal: AbortSignal) =>
  request<Correlation>('research/correlation', signal, { ...bounds(period), codes, ...settings })
export const getDistribution = (period: Period, code: string, signal: AbortSignal) =>
  request<DistributionResult>('research/distribution', signal, { ...bounds(period), code })
export const getLags = (
  period: Period,
  params: Settings & { x: string; y: string; max_lag: number },
  signal: AbortSignal,
) => request<Lags>('research/lags', signal, { ...bounds(period), ...params })
export const getAnomalies = (
  period: Period,
  code: string,
  transform: Settings['transform'],
  threshold: number,
  signal: AbortSignal,
) => request<Anomalies>('research/anomalies', signal, { ...bounds(period), code, transform, threshold })
