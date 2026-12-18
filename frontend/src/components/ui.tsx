import { useEffect, useRef, useState, type ReactNode } from 'react'
import { catalog, end, start, range, groups, meta, type Period } from '../api/client'

export function Icon({ id }: { id: string }) {
  return (
    <svg aria-hidden className="icon" viewBox="0 0 24 24">
      <use href={'#' + id} />
    </svg>
  )
}
export function notify(text: string, error = false) {
  window.dispatchEvent(new CustomEvent('notice', { detail: { text, error } }))
}
export function Toast() {
  const [msg, set] = useState<{ text: string; error: boolean }>()
  useEffect(() => {
    let timer: number
    function on(e: Event) {
      set((e as CustomEvent).detail)
      clearTimeout(timer)
      timer = window.setTimeout(() => set(undefined), 3600)
    }
    window.addEventListener('notice', on)
    return () => {
      window.removeEventListener('notice', on)
      clearTimeout(timer)
    }
  }, [])
  return msg ? (
    <button className={'toast ' + (msg.error ? 'error' : '')} role="status" onClick={() => set(undefined)}>
      <Icon id={msg.error ? 'info' : 'tick'} />
      {msg.text}
      <Icon id="close" />
    </button>
  ) : null
}
export function Section({
  title,
  children,
  tools,
  initial = true,
}: {
  title: string
  children: ReactNode
  tools?: ReactNode
  initial?: boolean
}) {
  const [open, set] = useState(initial)
  return (
    <section>
      <div className="sectionHead">
        <h2>
          <button aria-expanded={open} onClick={() => set(!open)}>
            {title}
            <Icon id="down" />
          </button>
        </h2>
        {open && tools}
      </div>
      <div hidden={!open} className="content">
        {children}
      </div>
    </section>
  )
}
export function Select({
  value,
  set,
  options,
  label,
}: {
  value: string
  set: (v: string) => void
  options: (string | [string, string])[]
  label: string
}) {
  return (
    <label>
      {label}
      <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
        {options.map((x) =>
          typeof x === 'string' ? (
            <option key={x}>{x}</option>
          ) : (
            <option key={x[0]} value={x[0]}>
              {x[1]}
            </option>
          ),
        )}
      </select>
    </label>
  )
}
export function Num({
  label,
  value,
  set,
  min,
  max,
  step = 1,
  live = false,
}: {
  label: string
  value: number
  set: (n: number) => void
  min: number
  max: number
  step?: number
  live?: boolean
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        key={live ? 'live' : value}
        min={min}
        max={max}
        step={step}
        defaultValue={value}
        onChange={(e) => {
          const input = e.currentTarget
          if (live && input.validity.valid && input.value !== '') set(input.valueAsNumber)
        }}
        onBlur={(e) => {
          if (live && !e.target.value) {
            e.target.value = String(value)
            return
          }
          const n = Math.min(max, Math.max(min, +(Math.round(+e.target.value / step) * step).toFixed(4)))
          e.target.value = String(n)
          set(n)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
    </label>
  )
}
export function Dates({ value, set }: { value: Period; set: (d: Period) => void }) {
  return (
    <div className="dates">
      <div className="presets">
        {[1, 3, 6, 12, 36, 60, 0].map((n, i) => (
          <button key={n} aria-pressed={String(value) === String(range(n))} onClick={() => set(range(n))}>
            {['1М', '3М', '6М', '1Г', '3Г', '5Л', 'Всё'][i]}
          </button>
        ))}
      </div>
      {value.map((s, i) => (
        <input
          key={i}
          aria-label={i ? 'Конец периода' : 'Начало периода'}
          type="date"
          min={start}
          max={end}
          value={s}
          onChange={(e) => set(i ? [value[0], e.target.value] : [e.target.value, value[1]])}
        />
      ))}
    </div>
  )
}
export function Picker({
  ids,
  set,
  items,
  limit = 5,
}: {
  ids: string[]
  set: (v: string[]) => void
  items?: string[]
  limit?: number
}) {
  const [q, search] = useState(''),
    [open, show] = useState(false)
  const name = (id: string) => (items ? id : `${meta(id).name} (${id})`)
  const options = items
    ? [items]
    : groups.map((_, g) => catalog.filter((c) => c.group === g).map((c) => c.id))
  const matches = options.map((arr) =>
    arr.filter((id) => (items ? id : id + ' ' + meta(id).name).toLowerCase().includes(q.toLowerCase())),
  )
  function toggle(id: string) {
    if (ids.includes(id)) set(ids.filter((x) => x !== id))
    else if (ids.length < limit) set([...ids, id])
    else notify('Можно выбрать до ' + limit + ' показателей', true)
  }
  return (
    <div
      className="picker"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') show(false)
      }}
    >
      <div className="tags">
        {ids.map((id, i) => (
          <button key={id} onClick={() => toggle(id)}>
            <i style={{ background: 'var(--c' + i + ')' }} />
            {name(id)}
            <Icon id="close" />
          </button>
        ))}
        <input
          placeholder={items ? 'Найти банк' : 'Найти показатель'}
          value={q}
          onFocus={() => show(true)}
          onClick={() => show(true)}
          onChange={(e) => {
            search(e.target.value)
            show(true)
          }}
        />
        <button aria-label="Список" onClick={() => show(!open)}>
          <Icon id="down" />
        </button>
      </div>
      {open && (
        <div className="menu">
          {!matches.flat().length && <p>Ничего не найдено</p>}
          {matches.map((arr, g) =>
            arr.length ? (
              <div key={g}>
                {!items && <small>{groups[g]}</small>}
                {arr.map((id) => (
                  <button key={id} aria-pressed={ids.includes(id)} onClick={() => toggle(id)}>
                    {name(id)}
                    {ids.includes(id) && <Icon id="tick" />}
                  </button>
                ))}
              </div>
            ) : null,
          )}
        </div>
      )}
    </div>
  )
}
export function save(url: string, file: string) {
  const a = document.createElement('a')
  a.download = file
  a.href = url
  a.click()
  notify('Экспорт · ' + file)
}
type Cell = number | string
export function Table({
  cols,
  rows,
  title,
  size = 8,
  reverse = false,
  renderFirstCell,
}: {
  cols: string[]
  rows: Cell[][]
  title: string
  size?: number
  reverse?: boolean
  renderFirstCell?: (value: Cell) => ReactNode
}) {
  const [sort, set] = useState(reverse ? 0 : -1),
    [desc, down] = useState(reverse),
    [page, go] = useState(0)
  const max = Math.max(0, Math.ceil(rows.length / size) - 1),
    p = Math.min(page, max)
  const data =
    sort < 0
      ? rows
      : [...rows].sort((a, b) => {
          const x = a[sort],
            y = b[sort]
          return (
            (desc ? -1 : 1) *
            (typeof x === 'number' && typeof y === 'number'
              ? x - y
              : String(x).localeCompare(String(y), 'ru', { numeric: true }))
          )
        })
  function csv() {
    const text = [cols, ...data]
      .map((r) =>
        r
          .map(
            (v) =>
              '"' + (typeof v === 'number' ? String(v).replace('.', ',') : v.replaceAll('"', '""')) + '"',
          )
          .join(';'),
      )
      .join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' }))
    save(url, title + '.csv')
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <div className="tableBox">
      <div className="bar">
        <h3>{title}</h3>
        <button onClick={csv} disabled={!rows.length}>
          <Icon id="download" />
          CSV
        </button>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {cols.map((c, i) => (
                <th key={i}>
                  <button
                    onClick={() => {
                      set(i)
                      down(i === sort ? !desc : true)
                      go(0)
                    }}
                  >
                    {c}
                    {sort === i ? desc ? ' ↓' : ' ↑' : <Icon id="sort" />}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.slice(p * size, p * size + size).map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => (
                  <td key={j} className={typeof v === 'string' && v !== '—' ? 'cell-text' : undefined}>
                    {j === 0 && renderFirstCell
                      ? renderFirstCell(v)
                      : typeof v === 'number'
                        ? v.toLocaleString('ru-RU', { maximumFractionDigits: 5 })
                        : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="empty">Нет подходящих данных</p>}
      {max > 0 && (
        <div className="pager">
          <button aria-label="Назад" disabled={!p} onClick={() => go(p - 1)}>
            <Icon id="back" />
          </button>
          {p + 1} / {max + 1}
          <button aria-label="Далее" disabled={p === max} onClick={() => go(p + 1)}>
            <Icon id="next" />
          </button>
        </div>
      )}
    </div>
  )
}
export function Busy({ text = 'Загрузка данных' }: { text?: string }) {
  return (
    <div className="busy" role="status">
      <i />
      {text}
    </div>
  )
}
export function Alert({ text, retry }: { text: string; retry?: () => void }) {
  return (
    <div role="alert" className="alert">
      <Icon id="info" />
      {text}
      {retry && (
        <button
          onClick={() => {
            history.replaceState(null, '', location.href.split('?')[0])
            retry()
          }}
        >
          Повторить
        </button>
      )}
    </div>
  )
}
export function useJob<T>() {
  const [result, set] = useState<T>(),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  const serial = useRef(0)
  async function run(fn: () => Promise<T>, message: string) {
    const n = ++serial.current
    wait(true)
    fail('')
    try {
      const data = await fn()
      if (n === serial.current) {
        set(data)
        notify(message)
      }
    } catch (e) {
      if (n === serial.current) {
        const msg = (e as Error).message
        fail(msg)
        notify(msg, true)
        set(undefined)
      }
    } finally {
      if (n === serial.current) wait(false)
    }
  }
  return { result, busy, error, run }
}
