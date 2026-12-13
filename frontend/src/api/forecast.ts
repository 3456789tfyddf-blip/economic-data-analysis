import { between, values, shift, type Period } from './client'
import { mean, sum } from '../utils/math'
export const models = [
  'Наивная',
  'Скользящее среднее',
  'Линейная регрессия',
  'Random Forest',
  'Gradient Boosting',
]
export const defaults = { lags: 3, window: 3, trees: 20, depth: 4, rate: 0.15 }
export type Setup = typeof defaults & {
  id: string
  period: Period
  daily: boolean
  test: number
  horizon: number
  selected: string[]
}
type Model = { predict: (x: number[]) => number; weights?: number[]; bias?: number }
const dot = (x: number[], b: number[]) => sum(x.map((v, i) => v * b[i]))
// Демо-реализация для локального режима. Признаки упорядочены от свежих к старым.
function linear(X: number[][], y: number[]): Model {
  const rows = X.map((r) => [1, ...r]),
    columns = rows[0].map((_, i) => rows.map((r) => r[i]))
  const a = columns.map((col, i) => [
    ...columns.map((other, j) => dot(col, other) + (i === j && i ? 1e-8 : 0)),
    dot(col, y),
  ])
  for (let i = 0; i < a.length; i++) {
    let pivot = i
    for (let j = i + 1; j < a.length; j++) if (Math.abs(a[j][i]) > Math.abs(a[pivot][i])) pivot = j
    ;[a[i], a[pivot]] = [a[pivot], a[i]]
    const d = a[i][i] || 1
    a[i] = a[i].map((n) => n / d)
    for (let j = 0; j < a.length; j++) if (i !== j) a[j] = a[j].map((n, k) => n - a[i][k] * a[j][i])
  }
  const [bias, ...weights] = a.map((r) => r.at(-1)!)
  return { bias, weights, predict: (x) => dot(x, weights) + bias }
}
function ensemble(X: number[][], y: number[], opts: Setup, boost: boolean): Model {
  let seed = 414
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const importance = X[0].map(() => 0),
    base = boost ? mean(y) : 0,
    scale = boost ? opts.rate : 1 / opts.trees
  const target = y.map((v) => v - base),
    all = y.map((_, i) => i)
  type Tree = (x: number[]) => number
  function grow(ids: number[], depth: number): Tree {
    const total = sum(ids.map((i) => target[i])),
      avg = total / ids.length
    if (!depth || ids.length < 5) return () => avg
    let gain = 0,
      feature = 0,
      cut = 0
    const offset = Math.floor(random() * importance.length)
    for (let j = 0; j < (boost ? importance.length : Math.ceil(Math.sqrt(importance.length))); j++) {
      const f = (offset + j) % importance.length
      let lo = Infinity,
        hi = -Infinity
      for (const i of ids) {
        lo = Math.min(lo, X[i][f])
        hi = Math.max(hi, X[i][f])
      }
      if (hi === lo) continue
      for (let s = 1; s < 12; s++) {
        const t = lo + ((hi - lo) * s) / 12
        let count = 0,
          left = 0
        for (const i of ids)
          if (X[i][f] <= t) {
            count++
            left += target[i]
          }
        if (!count || count === ids.length) continue
        const improvement =
          left ** 2 / count + (total - left) ** 2 / (ids.length - count) - total ** 2 / ids.length
        if (improvement > gain) {
          gain = improvement
          feature = f
          cut = t
        }
      }
    }
    if (!gain) return () => avg
    importance[feature] += gain
    const a = grow(
        ids.filter((i) => X[i][feature] <= cut),
        depth - 1,
      ),
      b = grow(
        ids.filter((i) => X[i][feature] > cut),
        depth - 1,
      )
    return (x) => (x[feature] <= cut ? a(x) : b(x))
  }
  const trees = Array.from({ length: opts.trees }, () => {
    const tree = grow(boost ? all : all.map(() => Math.floor(random() * all.length)), opts.depth)
    if (boost) all.forEach((i) => (target[i] -= scale * tree(X[i])))
    return tree
  })
  return {
    weights: importance.map((x) => (100 * x) / (sum(importance) || 1)),
    predict: (x) => base + scale * sum(trees.map((t) => t(x))),
  }
}
function fit(v: number[], model: string, o: Setup): Model {
  if (model === models[0]) return { predict: (x) => x[0] }
  if (model === models[1]) return { predict: (x) => mean(x.slice(0, o.window)) }
  const y = v.slice(o.lags),
    X = y.map((_, i) => v.slice(i, i + o.lags).reverse())
  return model === models[2] ? linear(X, y) : ensemble(X, y, o, model === models[4])
}
export function calculate(o: Setup) {
  const dates = between(o.period, o.daily),
    v = values(o.id, dates),
    split = v.length - Math.ceil((v.length * o.test) / 100)
  const futureDates: string[] = []
  let last = dates.at(-1)!
  for (let i = 0; i < o.horizon; i++) {
    if (o.daily) {
      let d = new Date(last)
      do {
        d.setUTCDate(d.getUTCDate() + 1)
      } while (!(d.getUTCDay() % 6))
      last = d.toISOString().slice(0, 10)
    } else last = shift(last, 1)
    futureDates.push(last)
  }
  const results = models
    .filter((model, i) => !i || o.selected.includes(model))
    .map((model) => {
      const lag = model === models[1] ? o.window : o.lags
      const train = fit(v.slice(0, split), model, o)
      const test = v.slice(split).map((_, i) => train.predict(v.slice(split + i - lag, split + i).reverse()))
      const errors = test.map((p, i) => v[split + i] - p)
      const final = fit(v, model, o),
        history = [...v]
      for (let i = 0; i < o.horizon; i++) history.push(final.predict(history.slice(-lag).reverse()))
      return {
        model,
        test,
        errors,
        mae: mean(errors.map(Math.abs)),
        rmse: Math.sqrt(mean(errors.map((e) => e ** 2))),
        future: history.slice(v.length),
        weights: final.weights,
        bias: final.bias,
      }
    })
  const baseline = results[0].mae
  return {
    o,
    dates,
    v,
    split,
    futureDates,
    baseline,
    results: results.filter((r) => o.selected.includes(r.model)).sort((a, b) => a.mae - b.mae),
  }
}
export type Result = ReturnType<typeof calculate>
