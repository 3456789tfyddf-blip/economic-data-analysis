import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { banks, bank, metrics, between, date, fmt, mock, type Period } from '../api/client'
import { bankIcon } from '../assets/icons/banks'
import { Section, Picker, Select, Table, Busy, Alert, notify } from './ui'
import { line, Chart } from './Chart'
import { cluster, mean } from '../utils/math'
export default function Banks({ period }: { period: Period }) {
  const months = between(period),
    [selectedReport, setReport] = useState(''),
    [q, search] = useState(''),
    [selected, pick] = useState(banks.slice(0, 3)),
    [metric, change] = useState(metrics[0]),
    [count, choose] = useState('3')
  const report = months.includes(selectedReport) ? selectedReport : (months.at(-1) ?? '')
  const rows = banks.map((_, i) => metrics.map((_, j) => bank(i, report, j)))
  const features = rows.map(([assets, capital]) => [assets, capital])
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
  if (!months.length)
    return (
      <Section title="Банковский сектор">
        <Alert text="Выберите период с отчётными датами на конец месяца." />
      </Section>
    )
  const points = banks.map((name, i) => ({ name, value: features[i] }))
  const clusters = Array.from({ length: k }, (_, j) => points.filter((_, i) => labels?.[i] === j))
  return (
    <>
      <Section title="Банковский сектор" tools={<small>25 банков · демо-выборка</small>}>
        <div className="fields">
          <label>
            Поиск
            <input
              type="search"
              value={q}
              placeholder="Название банка"
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <Select
            label="Отчётная дата"
            value={report}
            set={setReport}
            options={[...months].reverse().map((d) => [d, date(d)])}
          />
        </div>
        <Table
          title="Рейтинг банков, млрд ₽"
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
          rows={banks
            .map((b, i) => [b, ...rows[i]])
            .filter((r) => String(r[0]).toLowerCase().includes(q.trim().toLowerCase()))
            .sort((a, b) => Number(b[1]) - Number(a[1]))}
        />
      </Section>
      <Section title="Сравнение банков">
        <div className="fields">
          <Picker items={banks} ids={selected} set={pick} />
          <Select label="Показатель" options={metrics} value={metric} set={change} />
        </div>
        {selected.length < 2 || months.length < 2 ? (
          <Alert text="Выберите 2–5 банков и как минимум две отчётные даты в общем периоде." />
        ) : (
          <Chart
            title={metric + ', млрд ₽'}
            unit="млрд ₽"
            labels={months}
            series={selected.map((b) =>
              line(
                b,
                months.map((d) => bank(banks.indexOf(b), d, metrics.indexOf(metric))),
              ),
            )}
          />
        )}
      </Section>
      <Section title="Группировка банков">
        <div className="fields">
          <Select label="Число групп" options={['2', '3', '4', '5']} value={count} set={choose} />
          <button className="primary" disabled={isFetching} onClick={group}>
            Сгруппировать
          </button>
          <p>K-means по активам и капиталу на {date(report)}. Оба признака стандартизованы.</p>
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
                  title="Активы (X) и капитал (Y), млрд ₽"
                  zoomBothAxes
                  series={clusters.map((data, i) => ({
                    name: 'Группа ' + (i + 1),
                    data,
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
                      Группа {i + 1} · {a.length} банков
                    </b>{' '}
                    — средние активы {fmt(mean(a.map((p) => p.value[0])))} млрд ₽, капитал{' '}
                    {fmt(mean(a.map((p) => p.value[1])))} млрд ₽. {a.map((p) => p.name).join(', ')}.
                  </p>
                ))}
              </div>
              <p>Группы отражают сходство размеров банков. По ним нельзя судить о надёжности.</p>
            </>
          )
        )}
      </Section>
    </>
  )
}
