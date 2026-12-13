import ForecastWorker from '../api/worker?worker&inline'
import { useState } from 'react'
import { catalog, meta, mock, range, between, fmt, date } from '../api/client'
import { defaults, models, type Result, type Setup } from '../api/forecast'
import { Section, Select, Dates, Num, Table, Alert, Busy, useJob, Icon } from '../components/ui'
import { Chart, line, type Series } from '../components/Chart'
import { Histogram } from '../components/Distribution'
function compute(o: Setup) {
  return new Promise<Result>((resolve, reject) => {
    const worker = new ForecastWorker()
    worker.onmessage = (e) => {
      resolve(e.data)
      worker.terminate()
    }
    worker.onerror = () => {
      reject(Error('Не удалось рассчитать прогноз. Повторите запуск.'))
      worker.terminate()
    }
    worker.postMessage(o)
  })
}
export default function Forecast() {
  const [o, set] = useState<Setup>({
    ...defaults,
    id: 'M2',
    daily: false,
    period: range(120),
    selected: models,
    test: 20,
    horizon: 3,
  })
  const update = (patch: Partial<Setup>) => set((prev) => ({ ...prev, ...patch }))
  const { busy, run, result, error } = useJob<Result>()
  const n = between(o.period, o.daily).length,
    test = Math.ceil((n * o.test) / 100),
    min = o.daily ? 90 : 48
  const valid = o.period.every(Boolean) && n >= min && o.selected.length > 0
  function train() {
    run(async () => await mock(() => compute(o), 250), 'Прогноз рассчитан')
  }
  return (
    <>
      <Section title="Параметры прогноза">
        <div className="panel stack">
          <div className="fields">
            <Select
              label="Показатель"
              options={catalog.map((c) => [c.id, c.name])}
              value={o.id}
              set={(id) =>
                update({
                  id,
                  daily: meta(id).daily && o.daily,
                  horizon: meta(id).daily ? o.horizon : Math.min(6, o.horizon),
                })
              }
            />
            <Select
              label="Шаг"
              options={meta(o.id).daily ? ['Месяц', 'День'] : ['Месяц']}
              value={o.daily ? 'День' : 'Месяц'}
              set={(v) =>
                update({ daily: v === 'День', horizon: v === 'День' ? o.horizon : Math.min(o.horizon, 6) })
              }
            />
            <Num
              label={o.daily ? 'Горизонт, наблюдений' : 'Горизонт, мес.'}
              value={o.horizon}
              min={1}
              max={o.daily ? 30 : 6}
              set={(horizon) => update({ horizon })}
            />
            <Num label="Тест, %" value={o.test} min={20} max={30} set={(test) => update({ test })} />
          </div>
          <Dates value={o.period} set={(period) => update({ period })} />
          <div className="fields">
            {models.map((m) => (
              <label key={m} className="check">
                <input
                  type="checkbox"
                  checked={o.selected.includes(m)}
                  onChange={(e) =>
                    update({
                      selected: e.target.checked ? [...o.selected, m] : o.selected.filter((x) => x !== m),
                    })
                  }
                />
                {m}
              </label>
            ))}
          </div>
          <details>
            <summary>
              <Icon id="settings" />
              Расширенные настройки
            </summary>
            <div className="fields">
              <Num label="Лаги" min={1} max={12} value={o.lags} set={(lags) => update({ lags })} />
              <Num
                label="Окно среднего"
                min={2}
                max={12}
                value={o.window}
                set={(window) => update({ window })}
              />
              <Num label="Деревья" min={5} max={100} value={o.trees} set={(trees) => update({ trees })} />
              <Num label="Глубина" min={1} max={8} value={o.depth} set={(depth) => update({ depth })} />
              <Num
                label="Шаг бустинга"
                min={0.05}
                max={1}
                step={0.05}
                value={o.rate}
                set={(rate) => update({ rate })}
              />
              <button onClick={() => update(defaults)}>
                <Icon id="reset" />
                Сбросить
              </button>
            </div>
          </details>
          <div className="split">
            <i style={{ flex: n - test }} />
            <i style={{ flex: test }} />
            <i style={{ flex: o.horizon }} />
          </div>
          <div className="bar">
            <span>
              Обучение · {n - test}　 Тест · {test}　 Прогноз · {o.horizon}
            </span>
            <button className="primary" disabled={!valid || busy} onClick={train}>
              Обучить модели
            </button>
          </div>
          {!valid && (
            <Alert
              text={
                !o.selected.length
                  ? 'Выберите хотя бы одну модель.'
                  : 'Нужно не менее ' + min + ' наблюдений. Увеличьте период.'
              }
            />
          )}
          <small>
            Демонстрационный расчёт в браузере. Курсы приводятся к единице валюты. Дневной ряд моделирует
            будние дни без учёта праздников.
          </small>
        </div>
      </Section>
      {busy ? (
        <Busy text="Обучаем модели" />
      ) : error ? (
        <Alert text={error} retry={train} />
      ) : result ? (
        <>
          {JSON.stringify(o) !== JSON.stringify(result.o) && (
            <p className="summary">Настройки изменились. Ниже показан предыдущий расчёт.</p>
          )}
          <Output key={JSON.stringify(result.o)} data={result} />
        </>
      ) : (
        <p className="summary">
          Выберите модели и запустите обучение, чтобы сравнить ошибки и будущие значения.
        </p>
      )}
      <Section title="Как устроен прогноз" initial={false}>
        <div className="panel stack">
          <p>
            Наблюдения упорядочены по времени. Лаг 1 — последнее известное значение, лаг 2 — предыдущее. В
            тесте модель прогнозирует один шаг по известной истории без доступа к будущему.
          </p>
          <p>
            Для будущих дат модель заново обучается на всей истории и использует предыдущие прогнозы как
            входные данные. Наивная модель повторяет последнее значение, скользящее среднее использует
            заданное окно. Деревья в демо используют ограниченный набор порогов.
          </p>
          <p>
            Минимум 48 месяцев или 90 дневных наблюдений даёт хотя бы 10 или 18 тестовых точек соответственно.
            Прошлая точность не гарантирует будущих результатов.
          </p>
        </div>
      </Section>
    </>
  )
}
function Output({ data }: { data: Result }) {
  const { o, v, split, dates, results, futureDates, baseline } = data,
    best = results[0],
    c = meta(o.id)
  const [choice, choose] = useState(best.model),
    [metric, change] = useState('MAE'),
    [scope, show] = useState('Весь период'),
    [only, setOnly] = useState(false)
  const r = results.find((a) => a.model === choice)!,
    truth = v.slice(split),
    low = Math.min(...truth, ...r.test),
    high = Math.max(...truth, ...r.test)
  const offset = scope === 'Тестирование' ? split : scope === 'Прогноз' ? Math.max(0, v.length - 12) : 0,
    stop = scope === 'Тестирование' ? v.length : v.length + o.horizon
  const labels = [...dates, ...futureDates].slice(offset, stop)
  const series: Series[] = [
    {
      ...line('Факт', v.slice(offset)),
      color: '#273044',
      marks: [dates[split], dates.at(-1)!].filter((d) => labels.includes(d)),
    },
  ]
  for (const [i, m] of (only ? [best] : results).entries()) {
    const color = ['#2447f5', '#029987', '#d45b22', '#873fd0', '#bd4073'][i]
    const blank = Array(split).fill(null)
    if (scope !== 'Прогноз') series.push({ ...line(m.model, [...blank, ...m.test].slice(offset)), color })
    if (scope !== 'Тестирование')
      series.push({
        ...line(m.model, [...Array(v.length - 1).fill(null), v.at(-1), ...m.future].slice(offset)),
        dash: true,
        color,
      })
  }
  return (
    <>
      <Section title={'Прогноз · ' + c.name}>
        <div className="numbers">
          {[
            ['Лучшая по MAE', best.model],
            ['MAE, ' + c.unit, fmt(best.mae, 5)],
            ['Выигрыш к наивной', baseline ? fmt((1 - best.mae / baseline) * 100) + ' %' : '—'],
            [date(futureDates.at(-1)!), fmt(best.future.at(-1)!, 5) + ' ' + c.unit],
          ].map(([k, x]) => (
            <div key={k}>
              <small>{k}</small>
              <b>{x}</b>
            </div>
          ))}
        </div>
        <div className="fields">
          <Select
            label="Диапазон"
            value={scope}
            set={show}
            options={['Весь период', 'Тестирование', 'Прогноз']}
          />
          <label className="check">
            <input type="checkbox" checked={only} onChange={() => setOnly(!only)} />
            Только лучшая модель
          </label>
        </div>
        <Chart title={c.name + ', ' + c.unit} labels={labels} series={series} unit={c.unit} />
        <p>
          Обучение с {date(dates[0])}, тест с {date(dates[split])}, прогноз с {date(futureDates[0])}{' '}
          (пунктир).{' '}
          {best.mae >= baseline
            ? 'Ни одна выбранная модель не превзошла наивную.'
            : 'Минимальная ошибка у модели «' + best.model + '».'}
        </p>
      </Section>
      <Section
        title="Качество моделей"
        tools={<Select label="Метрика" value={metric} set={change} options={['MAE', 'RMSE']} />}
      >
        <div className="grid2">
          <Table
            title={'Ошибки, ' + c.unit}
            cols={['Модель', 'MAE', 'RMSE']}
            rows={results.map((m) => [m.model, m.mae, m.rmse])}
          />
          <Chart
            title={metric + ', ' + c.unit}
            labels={results.map((m) => m.model)}
            series={[
              { type: 'bar', name: metric, data: results.map((m) => (metric === 'MAE' ? m.mae : m.rmse)) },
            ]}
          />
        </div>
        <p>
          MAE — среднее абсолютное отклонение. RMSE — корень из средней квадратичной ошибки, сильнее реагирует
          на крупные промахи. Меньше — лучше.
        </p>
      </Section>
      <Section
        title="Анализ ошибок"
        tools={<Select label="Модель" value={choice} set={choose} options={results.map((m) => m.model)} />}
      >
        <Chart
          title={'Факт − прогноз, ' + c.unit}
          labels={dates.slice(split)}
          series={[{ ...line('Остаток', r.errors), marks: [0] }]}
        />
        <div className="grid2">
          <Histogram title="Распределение остатков" v={r.errors} />
          <Chart
            title={'Факт (X) и прогноз (Y), ' + c.unit}
            series={[
              { name: 'Тест', type: 'scatter', data: truth.map((x, i) => [x, r.test[i]]) },
              {
                name: 'Идеальный прогноз',
                data: [
                  [low, low],
                  [high, high],
                ],
                dash: true,
              },
            ]}
          />
        </div>
      </Section>
      <Section title="Важность признаков">
        {results.map((m) =>
          m.weights ? (
            <Chart
              key={m.model}
              title={
                m.model +
                (m.bias == null ? ' · важность, %' : ' · коэффициенты, свободный член ' + fmt(m.bias, 5))
              }
              labels={m.weights.map((_, i) => 'Лаг ' + (i + 1))}
              series={[{ name: m.model, type: 'bar', data: m.weights }]}
            />
          ) : null,
        )}
        <p>
          У ансамблей показана доля снижения квадратичной ошибки при разбиениях по каждому лагу. У наивной
          модели и скользящего среднего обучаемых весов нет.
        </p>
      </Section>
      <Section title="Будущие значения">
        <Table
          title={'Прогноз, ' + c.unit + ' · первой указана лучшая модель'}
          cols={['Дата', ...results.map((m) => m.model)]}
          rows={futureDates.map((d, i) => [d, ...results.map((m) => m.future[i])])}
        />
      </Section>
    </>
  )
}
