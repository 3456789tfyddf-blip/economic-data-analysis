import { useState } from 'react'
import { useQuery, useQueryClient, useIsFetching } from '@tanstack/react-query'
import {
  range,
  date,
  fmt,
  descriptions,
  getMacro,
  getCurrencies,
  getMetals,
  monthEnd,
  type Period,
} from '../api/client'
import type { Metric } from '../api/types'
import { Section, Table, Dates, Icon, Alert, QueryView, notify } from '../components/ui'
import { Chart, line } from '../components/Chart'
import Banks from '../components/Banks'
function signed(n: number) {
  return (n > 0 ? '+' : '') + fmt(n)
}
function Card({ c, group, index }: { c: Metric; group: number; index: number }) {
  const id = c.code.toUpperCase(),
    lead = id === 'RATE',
    s = c.statistics,
    money = group === 1,
    d = s?.change_per_nominal ?? s?.change ?? 0
  const title = c.name + ', ' + c.unit + (money && c.nominal ? ' за ' + fmt(c.nominal) + ' ' + id : '')
  return (
    <article className={'metric ' + (lead ? 'lead' : '')}>
      <div className="caption">
        {money ? (
          <>
            <svg className="flag">
              <use href={'#' + id} />
            </svg>
            <b>{id}</b>
          </>
        ) : group === 2 ? (
          <Icon id={'metal-' + id.toLowerCase()} />
        ) : null}
        <span>{c.name}</span>
        {!group && (
          <button
            className="hint"
            aria-label="Справка"
            title={descriptions[index]}
            onClick={() => notify(descriptions[index])}
          >
            <Icon id="info" />
          </button>
        )}
      </div>
      {!s ? (
        <p>Нет наблюдений</p>
      ) : (
        <>
          <div className="value">
            {fmt(s.last_per_nominal ?? s.last, money ? 4 : 2)}{' '}
            <span>
              {c.unit}
              {money && c.nominal && c.nominal > 1 ? ' / ' + fmt(c.nominal) : ''}
            </span>
          </div>
          <div className="change">
            <strong className={d > 0 ? 'up' : d < 0 ? 'negative' : ''}>
              {id === 'RATE'
                ? signed(d) + ' п. п.'
                : s.change_percent === null
                  ? '—'
                  : signed(s.change_percent) + ' %'}
            </strong>
            {id !== 'RATE' && (
              <span>
                {signed(d)} {c.unit}
              </span>
            )}
          </div>
          <Chart
            mini
            lead={lead}
            title={title}
            unit={c.unit}
            labels={c.history.map((p) => p.date)}
            series={[
              {
                ...line(
                  money ? id : c.name,
                  c.history.map((p) => p.value),
                  true,
                ),
                step: id === 'RATE',
              },
            ]}
          />
          <div className="stamp" title={'Файл обновлён ' + new Date(c.updated_at).toLocaleString('ru-RU')}>
            <span>{date(s.date)}</span>
            <span className="card-range" title="Минимум — максимум">
              <span>Мин. {fmt(s.min_per_nominal ?? s.min, money ? 4 : 2)}</span>
              <span>Макс. {fmt(s.max_per_nominal ?? s.max, money ? 4 : 2)}</span>
            </span>
          </div>
        </>
      )}
    </article>
  )
}
// Объединяем месяцы по ключу, оставляя пропуски у запаздывающих показателей.
function DataTables({ items, period, group }: { items: Metric[]; period: Period; group: number }) {
  const interval = '(' + period.map(date).join(' — ') + ')'
  const fields = items.map((c) => ({
    name: (group === 1 ? c.code.toUpperCase() : c.name) + ' (' + c.unit + (group === 1 ? ' / 1' : '') + ')',
    values: new Map(c.monthly.map((p) => [p.month, p.value])),
    s: c.statistics,
  }))
  const months = [...new Set(items.flatMap((c) => c.monthly.map((p) => p.month)))].sort()
  return (
    <>
      <Table
        title={'Сводка за период ' + interval}
        size={12}
        cols={['Показатель', 'Начало', 'Конец', 'Минимум', 'Максимум', 'Среднее', 'Медиана', 'Δ', 'Δ, %']}
        rows={fields.map(({ name, s }) => [
          name,
          s?.first ?? '—',
          s?.last ?? '—',
          s?.min ?? '—',
          s?.max ?? '—',
          s?.mean ?? '—',
          s?.median ?? '—',
          s?.change ?? '—',
          s?.change_percent ?? '—',
        ])}
      />
      <Table
        title={'История по месяцам ' + interval}
        size={12}
        reverse
        cols={['Дата', ...fields.map((f) => f.name)]}
        rows={months.map((m) => [monthEnd(m), ...fields.map((f) => f.values.get(m) ?? '—')])}
      />
      {group === 0 && <p>Изменение ставки указано в процентных пунктах.</p>}
      {group === 1 && <p>Курсы в таблицах приведены к одной единице валюты.</p>}
    </>
  )
}
export default function Overview() {
  const [period, set] = useState<Period>(range(12))
  const client = useQueryClient()
  const enabled = Boolean(period[0] && period[1] && period[0] <= period[1])
  const isFetching = useIsFetching({ queryKey: ['overview'] })
  const macro = useQuery({
    queryKey: ['overview', 'macro', period],
    enabled,
    queryFn: ({ signal }) => getMacro(period, signal),
  })
  const currencies = useQuery({
    queryKey: ['overview', 'currencies', period],
    enabled,
    queryFn: ({ signal }) => getCurrencies(period, signal),
  })
  const metals = useQuery({
    queryKey: ['overview', 'metals', period],
    enabled,
    queryFn: ({ signal }) => getMetals(period, signal),
  })
  const queries = [macro, currencies, metals]
  async function refresh() {
    try {
      await client.refetchQueries({ queryKey: ['overview'], type: 'active' }, { throwOnError: true })
      notify('Данные перечитаны из файлов')
    } catch {
      notify('Не удалось обновить данные', true)
    }
  }
  return (
    <>
      <div className="bar toolbar">
        <Dates value={period} set={set} />
        <div className="inline">
          <button disabled={!enabled || !!isFetching} onClick={refresh}>
            <Icon id="refresh" />
            Обновить
          </button>
        </div>
      </div>
      {!enabled ? (
        <Alert text="Проверьте начало и конец периода." />
      ) : (
        <>
          {queries.map((query, i) => {
            const updated = query.data?.data.map((c) => c.updated_at).sort()[0]
            return (
              <Section
                key={i}
                title={['Основные показатели', 'Курсы валют', 'Драгоценные металлы'][i]}
                tools={<small>{updated && 'Данные на ' + new Date(updated).toLocaleString('ru-RU')}</small>}
              >
                <QueryView query={query}>
                  {({ data }) => (
                    <>
                      <div className={i === 0 ? 'macro-grid' : 'grid4'}>
                        {data.map((c, index) => (
                          <Card key={c.code} c={c} group={i} index={index} />
                        ))}
                      </div>
                      <DataTables items={data} period={period} group={i} />
                    </>
                  )}
                </QueryView>
              </Section>
            )
          })}
          <Banks period={period} />
        </>
      )}
    </>
  )
}
