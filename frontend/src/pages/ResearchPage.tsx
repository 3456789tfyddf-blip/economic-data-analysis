import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  range,
  fmt,
  date,
  monthEnd,
  getIndicators,
  getComparison,
  getCorrelation,
  getDistribution,
  getAnomalies,
  getLags,
  type Period,
} from '../api/client'
import type { Comparison, Indicator, Settings } from '../api/types'
import { Section, Picker, Select, Table, Dates, Num, Alert, QueryView } from '../components/ui'
import { Chart, line, type Series } from '../components/Chart'
import { Distribution } from '../components/Distribution'
type Sample = { ids: string[]; period: Period }
const levels = 'Уровни',
  changes = 'Изменения',
  pearson = 'Пирсон',
  spearman = 'Спирмен'
const settings = (method: string, transform: string): Settings => ({
  method: method === pearson ? 'pearson' : 'spearman',
  transform: transform === levels ? 'levels' : 'changes',
})
export default function Research() {
  const indicators = useQuery({ queryKey: ['indicators'], queryFn: ({ signal }) => getIndicators(signal) })
  return <QueryView query={indicators}>{({ data }) => <ResearchForm catalog={data} />}</QueryView>
}
function ResearchForm({ catalog }: { catalog: Indicator[] }) {
  const [ids, set] = useState(['rate', 'loan', 'dep']),
    [period, setPeriod] = useState<Period>(range(60))
  // Черновик настроек применяем только по кнопке.
  const [sample, apply] = useState<Sample>({ ids, period })
  const comparison = useQuery({
    queryKey: ['comparison', sample],
    queryFn: ({ signal }) => getComparison(sample.period, sample.ids, signal),
  })
  const modified = ids.join() !== sample.ids.join() || period.join() !== sample.period.join()
  const valid = ids.length >= 2 && period[0] && period[1] && period[0] <= period[1]
  return (
    <>
      <Section title="Параметры исследования">
        <div className="panel stack">
          <div className="fields">
            <Picker catalog={catalog} ids={ids} set={set} />
          </div>
          <div className="bar">
            <Dates value={period} set={setPeriod} />
            <button
              className="primary"
              disabled={!valid || comparison.isFetching}
              onClick={() => (modified ? apply({ ids, period }) : comparison.refetch())}
            >
              Построить исследование
            </button>
          </div>
          <small>
            Выберите от 2 до 5 показателей. Для сравнения нужно хотя бы пять общих месяцев. Курсы указаны за
            единицу валюты.
          </small>
        </div>
      </Section>
      {!valid && <Alert text="Проверьте даты и выберите от двух до пяти показателей." />}
      {modified && (
        <p className="summary">
          Настройки изменились. Постройте исследование заново, чтобы обновить результаты.
        </p>
      )}
      <QueryView query={comparison}>
        {(data) => <Results key={JSON.stringify(sample)} {...sample} comparison={data} catalog={catalog} />}
      </QueryView>
    </>
  )
}
function Results({
  ids,
  period,
  comparison,
  catalog,
}: Sample & { comparison: Comparison; catalog: Indicator[] }) {
  const meta = (id: string) => catalog.find((c) => c.code === id)!
  const name = (id: string) => (meta(id).group === 'currencies' ? id.toUpperCase() : meta(id).name)
  const unitLabel = (id: string) =>
    meta(id).unit + (meta(id).group === 'currencies' ? ' за 1 ' + id.toUpperCase() : '')
  const label = (id: string) => name(id) + ', ' + unitLabel(id)
  const [mode, setMode] = useState('Индекс 100'),
    [transform, setT] = useState(levels),
    [method, setMethod] = useState(pearson),
    [pair, pick] = useState([0, 1]),
    [chosen, choose] = useState(ids[0]),
    [threshold, setZ] = useState(3),
    [zmode, setZMode] = useState(changes),
    [dist, setDist] = useState(ids[0])
  const options: [string, string][] = ids.map((id) => [id, name(id)])
  const dates = comparison.data[0].history.map((p) => monthEnd(p.month))
  const [a, b] = pair
  const params = settings(method, transform)
  const correlation = useQuery({
    queryKey: ['correlation', period, ids, params],
    queryFn: ({ signal }) => getCorrelation(period, ids, params, signal),
  })
  const distribution = useQuery({
    queryKey: ['distribution', period, dist],
    queryFn: ({ signal }) => getDistribution(period, dist, signal),
  })
  const search = zmode === levels ? 'levels' : 'changes'
  const anomalies = useQuery({
    queryKey: ['anomalies', period, chosen, search, threshold],
    queryFn: ({ signal }) => getAnomalies(period, chosen, search, threshold, signal),
    // При смене порога оставляем графики на месте до получения нового расчёта.
    placeholderData: (previous) =>
      previous?.code === chosen && previous.transform === search ? previous : undefined,
  })
  const names = ids.map(name)
  const correlationAxis = (id: string) =>
    transform === levels ? label(id) : `${name(id)}\nИзменение, ${id === 'rate' ? 'п. п.' : unitLabel(id)}`
  return (
    <>
      <div className="summary">
        {date(dates[0])} — {date(dates.at(-1)!)} · Месяцы · {comparison.observations} совместных наблюдений ·
        Исключено {comparison.excluded} · Рядов {ids.length}
      </div>
      <Section
        title="Сравнение динамики"
        tools={<Select label="Шкала" value={mode} set={setMode} options={['Индекс 100', 'Изменение, %']} />}
      >
        <Chart
          title={mode}
          axisNames={{
            x: 'Дата',
            y: mode === 'Индекс 100' ? 'Индекс (начало = 100)' : 'Изменение к началу, %',
          }}
          labels={dates}
          series={comparison.data.map(({ history }, i) => ({
            ...line(
              names[i],
              history.map((p) => (mode === 'Индекс 100' ? p.index : p.change_percent)),
            ),
            observations: { values: history.map((p) => p.value), unit: unitLabel(ids[i]) },
            marks: i ? [] : [mode === 'Индекс 100' ? 100 : 0],
          }))}
        />
        <Table
          title="Изменения за период"
          cols={['Ряд', 'Начало', 'Конец', 'Изменение, %', 'Индекс']}
          rows={comparison.data.map(({ code, statistics: s }) => [
            label(code),
            s.first,
            s.last,
            s.change_percent,
            s.index,
          ])}
        />
        <p>Индекс = 100 × значение / первое значение.</p>
      </Section>
      <Section title="Корреляции">
        <div className="fields">
          <Select label="Коэффициент" options={[pearson, spearman]} value={method} set={setMethod} />
          <Select label="Ряды для корреляций" options={[levels, changes]} value={transform} set={setT} />
        </div>
        <QueryView query={correlation}>
          {({ matrix, pairs, history, observations }) => {
            const r = matrix[a][b]
            const pair = pairs.find((p) => [p.x, p.y].includes(ids[a]) && [p.x, p.y].includes(ids[b]))
            return (
              <>
                <div className="grid2">
                  <div className="panel">
                    <h3>Матрица · {method}</h3>
                    <div className="scroll">
                      <table className="matrix">
                        <thead>
                          <tr>
                            <th />
                            {names.map((n, i) => (
                              <th key={i} title={n}>
                                {ids[i].toUpperCase()}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {matrix.map((row, i) => (
                            <tr key={i}>
                              <th>{ids[i].toUpperCase()}</th>
                              {row.map((n, j) => {
                                const shade = (n ?? 0) > 0 ? '--matrix-positive' : '--matrix-negative'
                                const strength = Math.min(Math.abs(n ?? 0) || 0, 1) * 100
                                return (
                                  <td key={j}>
                                    <button
                                      disabled={i === j}
                                      title={names[i] + ' / ' + names[j]}
                                      aria-pressed={i === a && j === b}
                                      style={{
                                        background: `color-mix(in srgb, var(${shade}) ${strength}%, var(--paper))`,
                                      }}
                                      onClick={() => pick([i, j])}
                                    >
                                      {fmt(n)}
                                    </button>
                                  </td>
                                )
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div
                      className="matrix-scale"
                      role="img"
                      aria-label="Шкала корреляции от −1, сильной обратной связи, через 0 до +1, сильной прямой связи"
                    >
                      <div className="matrix-scale-bar" />
                      <div className="matrix-scale-ticks" aria-hidden="true">
                        <span>−1</span>
                        <span>−0,5</span>
                        <span>0</span>
                        <span>+0,5</span>
                        <span>+1</span>
                      </div>
                    </div>
                    <p>Выберите ячейку для анализа пары. Синий означает прямую связь, красный — обратную.</p>
                  </div>
                  <Chart
                    title={name(ids[a]) + ' и ' + name(ids[b])}
                    axisNames={{ x: correlationAxis(ids[a]), y: correlationAxis(ids[b]) }}
                    series={[
                      {
                        type: 'scatter',
                        name: 'Наблюдения',
                        data: history.map((p) => [Number(p[ids[a]]), Number(p[ids[b]])]),
                      },
                    ]}
                  />
                </div>
                <p>
                  {method} · {observations} пар.{' '}
                  {r !== null
                    ? 'Коэффициент ' +
                      fmt(r, 3) +
                      '. ' +
                      (pair?.direction === 'near_zero'
                        ? 'Связь близка к нулю.'
                        : r > 0
                          ? 'Связь прямая.'
                          : 'Связь обратная.')
                    : 'У постоянного ряда коэффициент не определён.'}{' '}
                  {method === spearman ? 'Сравниваем ранги значений.' : 'Оцениваем линейную связь.'}{' '}
                  Корреляция не доказывает причинность.
                </p>
                <Table
                  title="Пары по силе связи"
                  cols={['Первый ряд', 'Второй ряд', 'Коэффициент', 'Наблюдения']}
                  rows={pairs.map((p) => [name(p.x), name(p.y), p.coefficient ?? '—', observations])}
                />
              </>
            )
          }}
        </QueryView>
      </Section>
      <Section
        title="Распределение"
        tools={<Select label="Показатель" options={options} value={dist} set={setDist} />}
      >
        <QueryView query={distribution}>
          {(data) => (
            <>
              <Distribution name={label(dist)} unit={unitLabel(dist)} data={data} />
              <Table
                title="Данные распределения"
                size={12}
                cols={['Дата', label(dist)]}
                rows={data.history.map((p) => [monthEnd(p.month), p.value])}
              />
            </>
          )}
        </QueryView>
      </Section>
      <LagAnalysis options={options} period={period} unitLabel={unitLabel} />
      <Section title="Поиск аномалий">
        <div className="fields">
          <Select label="Показатель" options={options} value={chosen} set={choose} />
          <Select
            label="Что искать"
            options={[
              [levels, 'Необычные значения'],
              [changes, 'Резкие изменения'],
            ]}
            value={zmode}
            set={setZMode}
          />
          <Num live label="Порог аномальности (σ)" min={1} max={4} step={0.1} value={threshold} set={setZ} />
        </div>
        <QueryView query={anomalies}>
          {({ statistics: stats, history, observations, change_unit, threshold }) => {
            const { mean: m, std_dev: s, max_abs_z: maxScore } = stats
            const zd = history.map((p) => monthEnd(p.month)),
              scores = history.map((p) => p.z_score)
            const out = history.flatMap((p, i) => (p.is_anomaly ? [i] : []))
            const scoreUnit = zmode === changes ? change_unit : unitLabel(chosen)
            const anomalyDetails: Series['details'] = (i) => {
              const p = history[i],
                z = p.z_score
              const direction =
                p.direction === 'above'
                  ? 'выше среднего'
                  : p.direction === 'below'
                    ? 'ниже среднего'
                    : 'на уровне среднего'
              return {
                rows: [
                  [name(chosen), fmt(p.value, 8) + ' ' + unitLabel(chosen)],
                  ['Изменение', p.change === null ? '—' : fmt(p.change, 8) + ' ' + change_unit],
                  ['Z-оценка', ((z ?? 0) > 0 ? '+' : '') + fmt(z, 4) + ' σ'],
                  ['Порог', fmt(threshold) + ' σ'],
                ],
                status: (p.is_anomaly ? 'Аномалия' : 'В пределах порога') + ' · ' + direction,
              }
            }
            return (
              <>
                <div className="numbers anomaly-stats">
                  {[
                    [
                      zmode === changes ? 'Среднее изменение' : 'Среднее значение',
                      fmt(m, 3) + ' ' + scoreUnit,
                    ],
                    ['Стандартное отклонение', fmt(s, 3) + ' ' + (chosen === 'rate' ? 'п. п.' : scoreUnit)],
                    ['Найдено аномалий', s ? stats.anomaly_count + ' из ' + observations : '—'],
                    ['Максимальное отклонение', s ? fmt(maxScore) + ' σ' : '—'],
                  ].map(([title, value]) => (
                    <div key={title}>
                      <small>{title}</small>
                      <b>{value}</b>
                    </div>
                  ))}
                </div>
                {s ? (
                  <>
                    <div className="grid2">
                      <Chart
                        title={label(chosen)}
                        axisNames={{ x: 'Дата', y: 'Уровень, ' + unitLabel(chosen) }}
                        labels={zd}
                        series={[
                          {
                            ...line(
                              name(chosen),
                              history.map((p) => p.value),
                            ),
                            points: out,
                            details: anomalyDetails,
                          },
                        ]}
                      />
                      <Chart
                        title="Отклонение от среднего (Z-score)"
                        axisNames={{ x: 'Дата', y: 'Отклонение от среднего\nв ст. откл.' }}
                        labels={zd}
                        series={[{ ...line('Z', scores), threshold, points: out, details: anomalyDetails }]}
                      />
                    </div>
                    <p>
                      {zmode === changes
                        ? 'Z = (изменение за месяц − среднее изменение) / стандартное отклонение изменений.'
                        : 'Z = (значение − среднее значение) / стандартное отклонение.'}{' '}
                      Штриховка показывает зоны аномалий (|Z| ≥ {fmt(threshold)}).{' '}
                      {out.length
                        ? 'Ромбами отмечены аномалии на обоих графиках (' +
                          fmt(stats.anomaly_percent) +
                          '% наблюдений).'
                        : 'При выбранном пороге аномалий нет.'}
                    </p>
                    <Table
                      title="Аномальные наблюдения"
                      cols={['Дата', 'Значение', 'Изменение', 'Z', 'Отклонение от среднего']}
                      rows={out.map((i) => [
                        zd[i],
                        history[i].value,
                        history[i].change ?? '—',
                        scores[i] ?? '—',
                        history[i].direction === 'above' ? 'Выше среднего' : 'Ниже среднего',
                      ])}
                    />
                  </>
                ) : (
                  <Alert text="Ряд постоянный. Стандартное отклонение равно нулю, Z-score не определён." />
                )}
              </>
            )
          }}
        </QueryView>
      </Section>
    </>
  )
}

function LagAnalysis({
  options,
  period,
  unitLabel,
}: {
  options: [string, string][]
  period: Period
  unitLabel: (id: string) => string
}) {
  const [method, setMethod] = useState(pearson),
    [transform, setTransform] = useState(levels),
    [pair, pick] = useState([0, 1]),
    [limit, setLimit] = useState(12),
    [lag, setLag] = useState(0)
  const [a, b] = pair
  const params = { ...settings(method, transform), x: options[a][0], y: options[b][0], max_lag: limit }
  const result = useQuery({
    queryKey: ['lags', period, params],
    queryFn: ({ signal }) => getLags(period, params, signal),
  })
  // Все сдвиги приходят вместе. Переключение графика не требует запроса.
  const lags = result.data?.lags ?? []
  const current = lags.find((l) => l.lag === lag) ?? lags.find((l) => l.lag === 0) ?? lags[0]
  const active = current?.lag ?? 0
  const best = lags.find((l) => l.lag === result.data?.best_lag)
  const lagLine = (i: number, key: 'x' | 'y') => ({
    ...line(
      options[i][1],
      current.history.map((p) => p[key]),
    ),
    observations: {
      values: current.history.map((p) => (key === 'x' ? p.x_value : p.y_value)),
      unit: unitLabel(options[i][0]),
      lag: {
        dates: current.history.map((p) => monthEnd(key === 'x' ? p.x_month : p.y_month)),
        shift: active,
        changes: transform === changes,
      },
    },
  })
  return (
    <Section title="Лаговый анализ">
      <div className="fields">
        <Select label="Коэффициент" options={[pearson, spearman]} value={method} set={setMethod} />
        <Select label="Ряды для лагов" options={[levels, changes]} value={transform} set={setTransform} />
        {pair.map((idx, j) => (
          <Select
            key={j}
            label={j ? 'Второй ряд' : 'Первый ряд'}
            options={options}
            value={options[idx][0]}
            set={(id) => {
              const n = options.findIndex(([code]) => code === id)
              pick(n === pair[1 - j] ? [b, a] : j ? [a, n] : [n, b])
              setLag(0)
            }}
          />
        ))}
        <Num label="Макс. лаг" min={1} max={12} value={limit} set={setLimit} />
        <Select
          label="Сдвиг"
          options={lags.map((l) => String(l.lag))}
          value={String(active)}
          set={(v) => setLag(+v)}
        />
      </div>
      <p>
        {method} · {transform}. При положительном лаге второй ряд берётся позже первого. Шаг — один месяц.
        Оставляем минимум три пары.
      </p>
      <QueryView query={result}>
        {() =>
          !current ? (
            <Alert text="Недостаточно пар для расчёта лагов." />
          ) : (
            <>
              <div className="grid2">
                <Chart
                  title="Корреляция по сдвигам"
                  axisNames={{ x: 'Сдвиг, мес.', y: 'Коэффициент корреляции' }}
                  onPick={(i) => setLag(lags[i].lag)}
                  labels={lags.map((l) => String(l.lag))}
                  series={[
                    {
                      name: 'Коэффициент',
                      type: 'bar',
                      data: lags.map((l) =>
                        l.coefficient !== null
                          ? { value: l.coefficient, selected: l.lag === active, negative: l.coefficient < 0 }
                          : null,
                      ),
                    },
                  ]}
                />
                <Chart
                  title={'Стандартизованные ряды · лаг ' + active}
                  axisNames={{ x: 'Дата первого ряда', y: 'Отклонение от среднего\nв ст. откл.' }}
                  labels={current.history.map((p) => monthEnd(p.x_month))}
                  series={[lagLine(a, 'x'), lagLine(b, 'y')]}
                />
              </div>
              <p>
                {best
                  ? 'Максимум по модулю при лаге ' +
                    best.lag +
                    ' (r = ' +
                    fmt(best.coefficient, 3) +
                    ', пар ' +
                    best.observations +
                    ').'
                  : 'Коэффициент не определён.'}{' '}
                Выбранный лаг — {active}, пар {current.observations}, r = {fmt(current.coefficient, 3)}.
              </p>
              <Table
                title="Результаты по лагам"
                cols={['Лаг', 'Коэффициент', 'Пар']}
                rows={lags.map((l) => [l.lag, l.coefficient ?? '—', l.observations])}
              />
            </>
          )
        }
      </QueryView>
    </Section>
  )
}
