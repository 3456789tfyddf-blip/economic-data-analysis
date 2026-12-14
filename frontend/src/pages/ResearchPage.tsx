import { useState } from 'react'
import { between, range, meta, values, fmt, date, mock, type Period } from '../api/client'
import { corr, delta, mean, sd, diff } from '../utils/math'
import { Section, Picker, Select, Table, Dates, Num, Alert, Busy, useJob } from '../components/ui'
import { Chart, line } from '../components/Chart'
import { Distribution } from '../components/Distribution'
type Sample = { ids: string[]; dates: string[]; daily: boolean }
const dailyName = 'Дни',
  monthName = 'Месяцы',
  levels = 'Уровни',
  changes = 'Изменения',
  pearson = 'Пирсон',
  spearman = 'Спирмен'
const name = (id: string) => meta(id).short
const unitLabel = (id: string) => meta(id).unit + (meta(id).group === 1 ? ' за 1 ' + id : '')
const label = (id: string) => name(id) + ', ' + unitLabel(id)
function index(v: number[], percent = false) {
  return v.map((x) => 100 * (x / v[0] - (percent ? 1 : 0)))
}
export default function Research() {
  const [ids, set] = useState(['RATE', 'LOAN', 'DEP']),
    [period, setPeriod] = useState<Period>(range(60)),
    [freq, setFreq] = useState(monthName)
  const { result, error, busy, run } = useJob<Sample>()
  const daily = ids.every((id) => meta(id).daily) && freq === dailyName
  function build() {
    run(
      () =>
        mock(() => {
          const dates = between(period, daily)
          if (ids.length < 2) throw Error('Выберите от двух до пяти показателей.')
          if (!period[0] || !period[1] || dates.length < 5)
            throw Error('Выберите период минимум с пятью совместными наблюдениями.')
          return { ids, dates, daily }
        }),
      'Исследование построено',
    )
  }
  const sample = result ?? { ids: ['RATE', 'LOAN', 'DEP'], dates: between(range(60)), daily: false }
  const modified =
    ids.join() !== sample.ids.join() ||
    daily !== sample.daily ||
    between(period, daily).join() !== sample.dates.join()
  return (
    <>
      <Section title="Параметры исследования">
        <div className="panel stack">
          <div className="fields">
            <Picker
              ids={ids}
              set={(v) => {
                set(v)
                if (v.some((id) => !meta(id).daily)) setFreq(monthName)
              }}
            />
            <Select
              label="Периодичность"
              options={ids.every((id) => meta(id).daily) ? [monthName, dailyName] : [monthName]}
              value={daily ? dailyName : monthName}
              set={setFreq}
            />
          </div>
          <div className="bar">
            <Dates value={period} set={setPeriod} />
            <button className="primary" disabled={busy} onClick={build}>
              Построить исследование
            </button>
          </div>
          <small>
            Выберите от 2 до 5 показателей. Дневной шаг доступен только для рядов с ежедневными наблюдениями.
            Курсы указаны за единицу валюты.
          </small>
        </div>
      </Section>
      {busy ? (
        <Busy text="Сопоставляем ряды" />
      ) : error ? (
        <Alert text={error} retry={build} />
      ) : (
        <>
          {modified && (
            <p className="summary">
              Настройки изменились. Постройте исследование заново, чтобы обновить результаты.
            </p>
          )}
          <Results key={JSON.stringify(result)} {...sample} />
        </>
      )}
    </>
  )
}
function Results({ ids, dates, daily }: Sample) {
  const [mode, setMode] = useState('Индекс 100'),
    [transform, setT] = useState(levels),
    [method, setMethod] = useState(pearson),
    [pair, pick] = useState([0, 1]),
    [limit, setLimit] = useState(12),
    [lag, setLag] = useState(0),
    [chosen, choose] = useState(ids[0]),
    [threshold, setZ] = useState(3),
    [zmode, setZMode] = useState(changes),
    [dist, setDist] = useState(ids[0])
  const options: [string, string][] = ids.map((id) => [id, name(id)])
  const raw = ids.map((id) => values(id, dates)),
    v = transform === levels ? raw : raw.map(diff),
    rank = method === spearman
  const [a, b] = pair,
    x = v[a],
    y = v[b],
    r = corr(x, y, rank),
    slope = (corr(x, y) * sd(y)) / sd(x)
  const estimate = (n: number) => mean(y) + slope * (n - mean(x))
  const pairs = ids
    .flatMap((id, i) =>
      ids.slice(i + 1).map((other, j) => ({ id, other, r: corr(v[i], v[i + j + 1], rank) })),
    )
    .sort((a, b) => (Math.abs(b.r) || 0) - (Math.abs(a.r) || 0))
  const width = Math.min(limit, x.length - 3)
  const align = (k: number) => {
    const n = x.length - Math.abs(k),
      i = Math.max(0, -k),
      j = Math.max(0, k)
    return [x.slice(i, i + n), y.slice(j, j + n)]
  }
  const lags = Array.from({ length: width * 2 + 1 }, (_, i) => {
    const k = i - width,
      [u, w] = align(k)
    return { k, r: corr(u, w, rank), n: u.length }
  })
  const best = lags.filter((l) => isFinite(l.r)).sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0],
    active = Math.min(width, Math.max(-width, lag)),
    [u, w] = align(active)
  const zd = zmode === levels ? dates : dates.slice(1),
    zraw = raw[ids.indexOf(chosen)],
    obs = zmode === levels ? zraw : diff(zraw),
    m = mean(obs),
    s = sd(obs),
    scores = obs.map((n) => (s ? (n - m) / s : 0))
  const out = scores.map((n, i) => (Math.abs(n) >= threshold ? i : -1)).filter((i) => i >= 0)
  const scoreUnit = zmode === changes && chosen === 'RATE' ? 'п. п.' : unitLabel(chosen)
  const maxScore = Math.max(...scores.map(Math.abs))
  const norm = (a: number[]) => {
    const m = mean(a),
      s = sd(a)
    return a.map((n) => (s ? (n - m) / s : 0))
  }
  const names = ids.map(name)
  const correlationAxis = (id: string) =>
    transform === levels ? label(id) : `${name(id)}\nИзменение, ${id === 'RATE' ? 'п. п.' : unitLabel(id)}`
  return (
    <>
      <div className="summary">
        {date(dates[0])} — {date(dates.at(-1)!)} · {daily ? 'Дни' : 'Месяцы'} · {dates.length} совместных
        наблюдений · Исключено 0 · Рядов {ids.length}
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
          series={raw.map((row, i) => ({
            ...line(names[i], index(row, mode !== 'Индекс 100')),
            marks: i ? [] : [mode === 'Индекс 100' ? 100 : 0],
          }))}
        />
        <Table
          title="Изменения за период"
          cols={['Ряд', 'Начало', 'Конец', 'Изменение, %', 'Индекс']}
          rows={raw.map((row, i) => [
            label(ids[i]),
            row[0],
            row.at(-1)!,
            (delta(row) / row[0]) * 100,
            index(row).at(-1)!,
          ])}
        />
        <p>
          Индекс = 100 × значение / первое значение. Наибольший итоговый индекс у ряда «
          {
            names[
              raw.map((row) => index(row).at(-1)!).indexOf(Math.max(...raw.map((row) => index(row).at(-1)!)))
            ]
          }
          ».
        </p>
      </Section>
      <Section title="Корреляции">
        <div className="fields">
          <Select label="Коэффициент" options={[pearson, spearman]} value={method} set={setMethod} />
          <Select
            label="Ряды для корреляций и лагов"
            options={[levels, changes]}
            value={transform}
            set={setT}
          />
        </div>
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
                        {ids[i]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {v.map((row, i) => (
                    <tr key={i}>
                      <th>{ids[i]}</th>
                      {v.map((col, j) => {
                        const n = corr(row, col, rank)
                        const shade = n > 0 ? '--matrix-positive' : '--matrix-negative'
                        const strength = Math.min(Math.abs(n) || 0, 1) * 100
                        return (
                          <td key={j}>
                            <button
                              disabled={i === j}
                              title={names[i] + ' / ' + names[j]}
                              aria-pressed={i === a && j === b}
                              style={{
                                background: `color-mix(in srgb, var(${shade}) ${strength}%, var(--paper))`,
                              }}
                              onClick={() => {
                                pick([i, j])
                                setLag(0)
                              }}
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
              { type: 'scatter', name: 'Наблюдения', data: x.map((n, i) => [n, y[i]]) },
              ...(isFinite(slope)
                ? [
                    {
                      name: 'Линейная регрессия',
                      data: [Math.min(...x), Math.max(...x)].map((n) => [n, estimate(n)]),
                    },
                  ]
                : []),
            ]}
          />
        </div>
        <p>
          {method} · {x.length} пар.{' '}
          {isFinite(r)
            ? 'Коэффициент ' +
              fmt(r, 3) +
              '. ' +
              (Math.abs(r) < 0.1 ? 'Связь близка к нулю.' : r > 0 ? 'Связь прямая.' : 'Связь обратная.')
            : 'У постоянного ряда коэффициент не определён.'}{' '}
          {rank ? 'Сравниваем ранги значений.' : 'Оцениваем линейную связь.'} Корреляция не доказывает
          причинность.
        </p>
        <Table
          title="Пары по силе связи"
          cols={['Первый ряд', 'Второй ряд', 'Коэффициент', 'Наблюдения']}
          rows={pairs.map((p) => [
            name(p.id),
            name(p.other),
            isFinite(p.r) ? +p.r.toFixed(4) : '—',
            x.length,
          ])}
        />
      </Section>
      <Section
        title="Распределение"
        tools={<Select label="Показатель" options={options} value={dist} set={setDist} />}
      >
        <Distribution name={label(dist)} unit={unitLabel(dist)} v={raw[ids.indexOf(dist)]} />
        <Table
          title="Данные распределения"
          cols={['Дата', label(dist)]}
          rows={dates.map((d, i) => [d, raw[ids.indexOf(dist)][i]])}
        />
      </Section>
      <Section title="Лаговый анализ">
        <div className="fields">
          {pair.map((idx, j) => (
            <Select
              key={j}
              label={j ? 'Второй ряд' : 'Первый ряд'}
              options={options}
              value={ids[idx]}
              set={(id) => {
                const n = ids.indexOf(id)
                pick(n === pair[1 - j] ? [b, a] : j ? [a, n] : [n, b])
                setLag(0)
              }}
            />
          ))}
          <Num label="Макс. лаг" min={1} max={12} value={limit} set={setLimit} />
          <Select
            label="Сдвиг"
            options={lags.map((l) => String(l.k))}
            value={String(active)}
            set={(v) => setLag(+v)}
          />
        </div>
        <p>
          {method} · {transform}. При положительном лаге второй ряд берётся позже первого. Шаг —{' '}
          {daily ? 'одно совместное наблюдение' : 'один месяц'}. Оставляем минимум три пары.
        </p>
        <div className="grid2">
          <Chart
            title="Корреляция по сдвигам"
            axisNames={{ x: daily ? 'Сдвиг, наблюдения' : 'Сдвиг, мес.', y: 'Коэффициент корреляции' }}
            onPick={(i) => setLag(lags[i].k)}
            labels={lags.map((l) => String(l.k))}
            series={[
              {
                name: 'Коэффициент',
                type: 'bar',
                data: lags.map((l) =>
                  isFinite(l.r)
                    ? { value: +l.r.toFixed(4), selected: l.k === active, negative: l.r < 0 }
                    : null,
                ),
              },
            ]}
          />
          <Chart
            title={'Стандартизованные ряды · лаг ' + active}
            axisNames={{ x: 'Дата первого ряда', y: 'Отклонение от среднего\nв ст. откл.' }}
            labels={dates.slice((transform === changes ? 1 : 0) + Math.max(-active, 0)).slice(0, u.length)}
            series={[line(names[a], norm(u)), line(names[b], norm(w))]}
          />
        </div>
        <p>
          {best
            ? 'Максимум по модулю при лаге ' + best.k + ' (r = ' + fmt(best.r, 3) + ', пар ' + best.n + ').'
            : 'Коэффициент не определён.'}{' '}
          Выбранный лаг — {active}, пар {u.length}, r = {fmt(lags[active + width].r, 3)}.
        </p>
        <Table
          title="Результаты по лагам"
          cols={['Лаг', 'Коэффициент', 'Пар']}
          rows={lags.map((l) => [l.k, isFinite(l.r) ? +l.r.toFixed(5) : '—', l.n])}
        />
      </Section>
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
          <Num label="Порог аномальности (σ)" min={1} max={4} step={0.1} value={threshold} set={setZ} />
        </div>
        <div className="numbers anomaly-stats">
          {[
            [zmode === changes ? 'Среднее изменение' : 'Среднее значение', fmt(m, 3) + ' ' + scoreUnit],
            ['Стандартное отклонение', fmt(s, 3) + ' ' + (chosen === 'RATE' ? 'п. п.' : scoreUnit)],
            ['Найдено аномалий', s ? out.length + ' из ' + obs.length : '—'],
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
                series={[{ ...line(name(chosen), zraw.slice(-zd.length)), points: out }]}
              />
              <Chart
                title="Отклонение от среднего (Z-score)"
                axisNames={{ x: 'Дата', y: 'Отклонение от среднего\nв ст. откл.' }}
                labels={zd}
                series={[{ ...line('Z', scores), threshold, points: out }]}
              />
            </div>
            <p>
              {zmode === changes
                ? 'Z = (изменение за ' +
                  (daily ? 'день' : 'месяц') +
                  ' − среднее изменение) / стандартное отклонение изменений.'
                : 'Z = (значение − среднее значение) / стандартное отклонение.'}{' '}
              Штриховка показывает зоны аномалий (|Z| ≥ {fmt(threshold)}).{' '}
              {out.length
                ? 'Ромбами отмечены аномалии на обоих графиках (' +
                  fmt((100 * out.length) / obs.length) +
                  '% наблюдений).'
                : 'При выбранном пороге аномалий нет.'}
            </p>
            <Table
              title="Аномальные наблюдения"
              cols={['Дата', 'Значение', 'Изменение', 'Z', 'Отклонение от среднего']}
              rows={out.map((i) => {
                const j = i + zraw.length - obs.length
                return [
                  zd[i],
                  zraw[j],
                  j ? zraw[j] - zraw[j - 1] : '—',
                  scores[i],
                  scores[i] > 0 ? 'Выше среднего' : 'Ниже среднего',
                ]
              })}
            />
          </>
        ) : (
          <Alert text="Ряд постоянный. Стандартное отклонение равно нулю, Z-score не определён." />
        )}
      </Section>
    </>
  )
}
