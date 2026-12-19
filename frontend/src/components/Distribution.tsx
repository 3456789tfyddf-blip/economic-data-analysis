import type { DistributionResult } from '../api/types'
import { fmt } from '../api/client'
import { Chart } from './Chart'
export function Distribution({ data, name, unit }: { data: DistributionResult; name: string; unit: string }) {
  const { statistics: s, histogram } = data
  const q = [s.min, s.q1, s.median, s.q3, s.max]
  return (
    <>
      <div className="grid2">
        <Chart
          title={'Частоты · ' + name}
          axisNames={{ x: 'Интервал, ' + unit, y: 'Число наблюдений' }}
          labels={histogram.map((h) => fmt(h.lower, 4) + ' – ' + fmt(h.upper, 4))}
          series={[{ name: 'Наблюдения', type: 'bar', data: histogram.map((h) => h.count) }]}
        />
        <Chart
          title="Размах и квартили"
          axisNames={{ x: 'Показатель', y: 'Значение, ' + unit }}
          labels={[name]}
          series={[
            {
              name,
              type: 'boxplot',
              data: [q],
              details: () => ({
                rows: [
                  'Минимум',
                  'Первый квартиль (25%)',
                  'Медиана (50%)',
                  'Третий квартиль (75%)',
                  'Максимум',
                ].map((label, i) => [label, fmt(q[i], 5)]),
              }),
            },
          ]}
        />
      </div>
      <div className="numbers">
        {['Минимум', 'Q1', 'Медиана', 'Q3', 'Максимум', 'Среднее', 'Ст. отклонение'].map((x, i) => (
          <div key={x}>
            <small>{x}</small>
            <b>{fmt([...q, s.mean, s.std_dev][i], 5)}</b>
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
