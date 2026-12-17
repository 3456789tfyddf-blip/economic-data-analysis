import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { banks, bank, metrics, between, date, fmt, mock, type Period } from '../api/client'
import { bankIcon } from '../assets/icons/banks'
import { Section, Picker, Select, Table, Busy, Alert, notify } from './ui'
import { line, Chart } from './Chart'
import { cluster, mean } from '../utils/math'
export default function Banks({ period }: { period: Period }) {
  const quarters = between(period).filter(
    (d) => d >= '2023-09-30' && d <= '2026-06-30' && Number(d.slice(5, 7)) % 3 === 0,
  )
  const [selected, pick] = useState(banks.slice(0, 3)),
    [count, choose] = useState('3')
  const report = quarters.at(-1) ?? ''
  const rows = banks.map((_, i) => metrics.map((_, j) => bank(i, report, j)))
  const features = rows.map(([assets, , profit]) => [assets, profit])
  const k = Number(count)
  const {
    data: labels,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ['bank-groups', report, k],
    enabled: Boolean(report),
    queryFn: () => mock(() => cluster(features, k)),
  })
  async function group() {
    const result = await refetch()
    notify(result.error ? result.error.message : 'Банки сгруппированы', Boolean(result.error))
  }
  if (!report)
    return (
      <Section title="Банковский сектор">
        <Alert text="Выберите период, включающий конец квартала с 30.09.2023 по 30.06.2026." />
      </Section>
    )
  const points = banks.map((name, i) => ({ name, value: features[i] }))
  const clusters = Array.from({ length: k }, (_, j) => points.filter((_, i) => labels?.[i] === j))
  return (
    <Section title="Банковский сектор" tools={<small>{banks.length} банков · демо-выборка</small>}>
      <Table
        key={report}
        title={'Рейтинг банков на ' + date(report) + ', млрд ₽'}
        size={10}
        cols={['Банк', ...metrics]}
        renderFirstCell={(name) => (
          <span className="bank-name">
            <img
              src={bankIcon(String(name))}
              width={22}
              height={22}
              style={{
                outlineColor: labels
                  ? 'var(--c' + labels[banks.indexOf(String(name))] + ')'
                  : 'var(--border)',
              }}
              alt=""
            />
            {name}
          </span>
        )}
        rows={banks.map((b, i) => [b, ...rows[i]]).sort((a, b) => Number(b[1]) - Number(a[1]))}
      />
      <div className="bank-comparison">
        <div className="fields">
          <h3>Сравнение банков</h3>
          <Picker items={banks} ids={selected} set={pick} />
        </div>
        {selected.length < 2 || quarters.length < 2 ? (
          <Alert text="Выберите 2–5 банков и период хотя бы с двумя квартальными отчётами." />
        ) : (
          metrics.map((metric, index) => (
            <Chart
              key={metric}
              compactLines
              title={metric + ', млрд ₽'}
              unit="млрд ₽"
              labels={quarters}
              series={selected.map((b) =>
                line(
                  b,
                  quarters.map((d) => bank(banks.indexOf(b), d, index)),
                ),
              )}
            />
          ))
        )}
      </div>
      <div className="fields bank-grouping">
        <h3>Группировка банков</h3>
        <Select label="Число групп" options={['2', '3', '4', '5']} value={count} set={choose} />
        <button className="primary" disabled={isFetching} onClick={group}>
          Сгруппировать
        </button>
        <p>K-means по активам и прибыли на {date(report)}</p>
      </div>
      {isFetching ? (
        <Busy />
      ) : error ? (
        <Alert text={error.message} retry={group} />
      ) : (
        labels && (
          <>
            <div className="bank-clusters">
              <Chart
                title="Активы (X) и прибыль (Y), млрд ₽"
                zoomBothAxes
                series={clusters.map((data, i) => ({
                  name: 'Группа ' + (i + 1),
                  data,
                  outline: data.map((point) => point.value),
                  type: 'scatter',
                  symbolImage: bankIcon,
                  symbolSize: 26,
                }))}
              />
            </div>
            <div className="notes">
              {clusters.map((a, i) => (
                <p key={i}>
                  <b>
                    Группа {i + 1} ({a.length})
                  </b>{' '}
                  — средние активы {fmt(mean(a.map((p) => p.value[0])))} млрд ₽, прибыль{' '}
                  {fmt(mean(a.map((p) => p.value[1])))} млрд ₽. {a.map((p) => p.name).join(', ')}.
                </p>
              ))}
            </div>
            <p>Перед группировкой активы и прибыль стандартизируются.</p>
          </>
        )
      )}
    </Section>
  )
}
