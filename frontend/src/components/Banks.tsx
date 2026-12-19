import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getBanks, getBankSeries, getBankClusters, date, fmt, type Period } from '../api/client'
import { bankIcon } from '../assets/icons/banks'
import { Section, Picker, Select, Table, QueryView, Alert, notify } from './ui'
import { line, Chart } from './Chart'
const metrics = ['Активы', 'Капитал', 'Прибыль']
const keys = ['assets', 'capital', 'profit'] as const
export default function Banks({ period }: { period: Period }) {
  const [selected, pick] = useState(['1481', '1000', '354']),
    [count, choose] = useState('3')
  const k = Number(count)
  const ranking = useQuery({
    queryKey: ['overview', 'banks', period],
    queryFn: ({ signal }) => getBanks(period, signal),
  })
  const report = ranking.data?.date
  const series = useQuery({
    queryKey: ['overview', 'series', period, selected],
    enabled: !!report && selected.length >= 2,
    queryFn: ({ signal }) => getBankSeries(period, selected, signal),
  })
  const grouping = useQuery({
    queryKey: ['overview', 'cluster', period, k],
    enabled: !!report,
    queryFn: ({ signal }) => getBankClusters(period, k, signal),
  })
  async function group() {
    const result = await grouping.refetch()
    notify(result.error?.message ?? 'Банки сгруппированы', !!result.error)
  }
  const banks = ranking.data?.data ?? []
  // Связываем участников групп с финансовыми показателями по номеру ЦБ.
  const labels = new Map<string, number>()
  const clusters =
    grouping.data?.data.map((g) =>
      g.banks.map((id) => {
        const bank = banks.find((b) => b.registration_number === id)!
        labels.set(bank.name, g.group - 1)
        return { name: bank.name, value: [bank.assets, bank.profit] }
      }),
    ) ?? []
  return (
    <Section
      title="Банковский сектор"
      tools={
        report && (
          <small>
            {banks.length} банков · {date(report)}
          </small>
        )
      }
    >
      <QueryView query={ranking}>
        {() =>
          !report ? (
            <Alert text="Нет отчётов за этот период. Выберите период с концом квартала с 30.09.2023 по 30.06.2026." />
          ) : (
            <>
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
                        outlineColor: labels.has(String(name))
                          ? 'var(--c' + labels.get(String(name)) + ')'
                          : 'var(--border)',
                      }}
                      alt=""
                    />
                    {name}
                  </span>
                )}
                rows={banks.map((b) => [b.name, b.assets, b.capital, b.profit])}
              />
              <div className="bank-comparison">
                <div className="fields">
                  <h3>Сравнение банков</h3>
                  <Picker items={banks} ids={selected} set={pick} />
                </div>
                {selected.length < 2 ? (
                  <Alert text="Выберите от двух до пяти банков." />
                ) : (
                  <QueryView query={series}>
                    {({ data, unit }) => {
                      const quarters = data[0].history.map((p) => p.date)
                      if (quarters.length < 2)
                        return <Alert text="Выберите период хотя бы с двумя квартальными отчётами." />
                      return keys.map((key, i) => (
                        <Chart
                          key={key}
                          compactLines
                          title={metrics[i] + ', ' + unit}
                          unit={unit}
                          labels={quarters}
                          series={data.map((b) =>
                            line(
                              b.name,
                              b.history.map((p) => p[key]),
                            ),
                          )}
                        />
                      ))
                    }}
                  </QueryView>
                )}
              </div>
              <div className="fields bank-grouping">
                <h3>Группировка банков</h3>
                <Select label="Число групп" options={['2', '3', '4', '5']} value={count} set={choose} />
                <button className="primary" disabled={grouping.isFetching} onClick={group}>
                  Сгруппировать
                </button>
                <p>K-means по активам и прибыли на {date(report)}</p>
              </div>
              <QueryView query={grouping}>
                {({ data: summary }) => (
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
                            Группа {i + 1} ({summary[i].count})
                          </b>{' '}
                          — средние активы {fmt(summary[i].mean_assets)} млрд ₽, прибыль{' '}
                          {fmt(summary[i].mean_profit)} млрд ₽. {a.map((p) => p.name).join(', ')}.
                        </p>
                      ))}
                    </div>
                    <p>Перед группировкой активы и прибыль стандартизируются.</p>
                  </>
                )}
              </QueryView>
            </>
          )
        }
      </QueryView>
    </Section>
  )
}
