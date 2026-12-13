export const sum = (a: number[]) => a.reduce((s, v) => s + v, 0)
export const mean = (a: number[]) => sum(a) / a.length
export function sd(a: number[]) {
  const m = mean(a)
  return Math.sqrt(mean(a.map((x) => (x - m) ** 2)))
}
export const delta = (a: number[]) => a.at(-1)! - a[0]
export const diff = (a: number[]) => a.slice(1).map((x, i) => x - a[i])
export function quantiles(a: number[]) {
  const b = [...a].sort((x, y) => x - y)
  return [0, 0.25, 0.5, 0.75, 1].map((q) => {
    const n = (b.length - 1) * q,
      i = Math.floor(n)
    return b[i] + (b[Math.ceil(n)] - b[i]) * (n - i)
  })
}
function ranks(a: number[]) {
  const b = [...a].sort((x, y) => x - y),
    r = new Map<number, number>()
  for (let i = 0; i < b.length;) {
    let j = i + 1
    while (b[j] === b[i] && j < b.length) j++
    r.set(b[i], (i + j + 1) / 2)
    i = j
  }
  return a.map((x) => r.get(x)!)
}
export function corr(a: number[], b: number[], rank = false) {
  if (a.length < 3) return NaN
  if (rank) return corr(ranks(a), ranks(b))
  const x = mean(a),
    y = mean(b)
  return mean(a.map((v, i) => (v - x) * (b[i] - y))) / (sd(a) * sd(b))
}
export function cluster(rows: number[][], k: number) {
  const z = rows.map((row) =>
    row.map((v, i) => {
      const col = rows.map((r) => r[i])
      return (v - mean(col)) / (sd(col) || 1)
    }),
  )
  let centers = Array.from({ length: k }, (_, i) => z[Math.floor((i * z.length) / k)]),
    labels: number[] = []
  for (let n = 0; n < 40; n++) {
    labels = z.map(([x, y]) => {
      const d = centers.map(([a, b]) => (x - a) ** 2 + (y - b) ** 2)
      return d.indexOf(Math.min(...d))
    })
    centers = centers.map((p, j) => {
      const group = z.filter((_, i) => labels[i] === j)
      return group.length ? p.map((_, i) => mean(group.map((r) => r[i]))) : p
    })
  }
  return labels
}
