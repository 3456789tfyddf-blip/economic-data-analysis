import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import {
  range,
  date,
  fmt,
  catalog,
  groups,
  descriptions,
  mock,
  between,
  values,
  meta,
  type Period,
} from '../api/client'
import { Section, Table, Dates, Select, Icon, Alert, Busy, notify } from '../components/ui'
import { Chart, line } from '../components/Chart'
import { delta, mean, quantiles } from '../utils/math'
import Banks from '../components/Banks'
function signed(n: number) {
  return (n > 0 ? '+' : '') + fmt(n)
}
function Card({ id, period, lead }: { id: string; period: Period; lead: boolean }) {
  const c = meta(id),
    dates = between(period, c.daily),
    v = values(id, dates, true),
    d = delta(v),
    money = c.group === 1
  const title = c.name + ', ' + c.unit + (money ? ' за ' + fmt(c.nom) + ' ' + id : '')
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
        ) : c.group === 2 ? (
          <Icon id={'metal-' + id.toLowerCase()} />
        ) : null}
        <span>{c.name}</span>
        {!c.group && (
          <button
            className="hint"
            aria-label="Справка"
            title={descriptions[catalog.indexOf(c)]}
            onClick={() => notify(descriptions[catalog.indexOf(c)])}
          >
            <Icon id="info" />
          </button>
        )}
      </div>
      {!v.length ? (
        <p>Нет наблюдений</p>
      ) : (
        <>
          <div className="value">
            {fmt(v.at(-1)!, money ? 4 : 2)}{' '}
            <span>
              {c.unit}
              {money && c.nom > 1 ? ' / ' + fmt(c.nom) : ''}
            </span>
          </div>
          <div className="change">
            <strong className={d > 0 ? 'up' : d < 0 ? 'negative' : ''}>
              {id === 'RATE' ? signed(d) + ' п. п.' : signed((d / v[0]) * 100) + ' %'}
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
            labels={dates}
            series={[{ ...line(c.short, v, true), step: id === 'RATE' }]}
          />
          <div className="stamp">
            <span>{date(dates.at(-1)!)}</span>
            {c.group !== 0 && (
              <span title="Минимум — максимум">
                {fmt(Math.min(...v))} – {fmt(Math.max(...v))}
              </span>
            )}
          </div>
        </>
      )}
    </article>
  )
}
function DataTables({ period }: { period: Period }) {
  const [group, set] = useState(groups[0]),
    dates = between(period),
    items = catalog.filter((c) => groups[c.group] === group)
  const fields = items.map(
    (c) => [c.short + ' (' + c.unit + (c.group === 1 ? ' / 1' : '') + ')', values(c.id, dates)] as const,
  )
  return (
    <Section
      title="Статистика и история"
      tools={<Select label="Группа" value={group} set={set} options={groups} />}
    >
      {dates.length ? (
        <>
          <Table
            title="Описательная статистика"
            size={12}
            cols={['Показатель', 'Начало', 'Конец', 'Минимум', 'Максимум', 'Среднее', 'Медиана', 'Δ', 'Δ, %']}
            rows={fields.map(([name, v], i) => [
              name,
              v[0],
              v.at(-1)!,
              Math.min(...v),
              Math.max(...v),
              mean(v),
              quantiles(v)[2],
              delta(v),
              items[i].id === 'RATE' ? '—' : (delta(v) / v[0]) * 100,
            ])}
          />
          <Table
            title="Значения на конец месяца"
            reverse
            cols={['Дата', ...fields.map((f) => f[0])]}
            rows={dates.map((d, i) => [d, ...fields.map((f) => f[1][i])])}
          />
          <p>Курсы приведены к одной единице валюты. Изменение ставки указано в процентных пунктах.</p>
        </>
      ) : (
        <Alert text="В диапазоне нет полных месячных наблюдений." />
      )}
    </Section>
  )
}
export default function Overview() {
  const [period, set] = useState<Period>(range(12))
  const { data, isFetching, error, refetch, dataUpdatedAt } = useQuery({
    queryKey: ['overview', ...period],
    queryFn: () => mock(() => ({ monthly: between(period), daily: between(period, true) })),
  })
  const refresh = async () => {
    const r = await refetch()
    notify(r.error ? 'Не удалось обновить данные' : 'Данные обновлены', !!r.error)
  }
  return (
    <>
      <div className="bar toolbar">
        <Dates value={period} set={set} />
        <div className="inline">
          {data && <small>Обновлено в {new Date(dataUpdatedAt).toLocaleTimeString('ru-RU')}</small>}
          <button disabled={isFetching} onClick={refresh}>
            <Icon id="refresh" />
            Обновить
          </button>
        </div>
      </div>
      {!period[0] || !period[1] || period[0] > period[1] ? (
        <Alert text="Проверьте начало и конец периода." />
      ) : error ? (
        <Alert text={error.message} retry={refresh} />
      ) : isFetching || !data ? (
        <Busy />
      ) : !data.daily.length && !data.monthly.length ? (
        <Alert text="В выбранном периоде нет наблюдений. Расширьте диапазон." />
      ) : (
        <>
          {groups.map((group, i) => (
            <div key={group}>
              <Section
                title={['Основные показатели', 'Курсы валют', 'Драгоценные металлы'][i]}
                tools={<small>{['Ставка и объёмы', 'К рублю', 'Цена за грамм'][i]}</small>}
              >
                <div className="grid4">
                  {catalog
                    .filter((c) => c.group === i)
                    .map((c) => (
                      <Card key={c.id} id={c.id} period={period} lead={c.id === 'RATE'} />
                    ))}
                </div>
              </Section>
              {i === 0 && (
                <Section title="Динамика показателей" tools={<small>Синтетические ряды</small>}>
                  <div className="grid2">
                    {catalog.slice(0, 4).map((c) => {
                      const dates = c.daily ? data.daily : data.monthly
                      return dates.length ? (
                        <Chart
                          key={c.id}
                          title={c.name + ', ' + c.unit}
                          unit={c.unit}
                          labels={dates}
                          series={[{ ...line(c.short, values(c.id, dates), true), step: c.id === 'RATE' }]}
                        />
                      ) : (
                        <Alert key={c.id} text={c.name + ' — нет месячных данных'} />
                      )
                    })}
                  </div>
                </Section>
              )}
            </div>
          ))}
          <DataTables period={period} />
          <Banks period={period} />
        </>
      )}
    </>
  )
}
