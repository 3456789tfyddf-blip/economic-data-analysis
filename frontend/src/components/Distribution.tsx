import { quantiles, mean, sd } from '../utils/math'
import { fmt } from '../api/client'
import { Chart } from './Chart'
export function Histogram({ v, title, unit }: { v: number[]; title: string; unit?: string }) {
  const low = Math.min(...v),
    high = Math.max(...v),
    n = low === high ? 1 : Math.min(25, Math.ceil(Math.sqrt(v.length))),
    width = (high - low) / n || 1
  const counts = Array<number>(n).fill(0)
  v.forEach((x) => counts[Math.min(n - 1, Math.floor((x - low) / width))]++)
  return (
    <Chart
      title={title}
      axisNames={unit ? { x: 'Интервал, ' + unit, y: 'Число наблюдений' } : undefined}
      labels={counts.map(
        (_, i) => fmt(low + i * width, 4) + ' – ' + fmt(Math.min(high, low + (i + 1) * width), 4),
      )}
      series={[{ name: 'Наблюдения', type: 'bar', data: counts }]}
    />
  )
}
export function Distribution({ v, name, unit }: { v: number[]; name: string; unit: string }) {
  const q = quantiles(v)
  return (
    <>
      <div className="grid2">
        <Histogram title={'Частоты · ' + name} v={v} unit={unit} />
        <Chart
          title="Размах и квартили"
          axisNames={{ x: 'Показатель', y: 'Значение, ' + unit }}
          labels={[name]}
          series={[{
            name,
            type: 'boxplot',
            data: [q],
            details: () => ({
              rows: ['Минимум', 'Первый квартиль (25%)', 'Медиана (50%)', 'Третий квартиль (75%)', 'Максимум']
                .map((label, i) => [label, fmt(q[i], 5)]),
            }),
          }]}
        />
      </div>
      <div className="numbers">
        {['Минимум', 'Q1', 'Медиана', 'Q3', 'Максимум', 'Среднее', 'Ст. отклонение'].map((x, i) => (
          <div key={x}>
            <small>{x}</small>
            <b>{fmt([...q, mean(v), sd(v)][i], 5)}</b>
          </div>
        ))}
      </div>
      <p>
        Центральные 50% наблюдений лежат между {fmt(q[1], 5)} и {fmt(q[3], 5)}. Границы усов показывают
        минимум и максимум.
      </p>
    </>
  )
}
