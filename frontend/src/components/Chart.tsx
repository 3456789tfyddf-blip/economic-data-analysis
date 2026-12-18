import { useEffect, useRef, useState } from 'react'
import * as ec from 'echarts/core'
import { LineChart, BarChart, ScatterChart, BoxplotChart, CustomChart } from 'echarts/charts'
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
  DataZoomComponent,
  MarkLineComponent,
  MarkAreaComponent,
  MarkPointComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { Icon, save } from './ui'
import { date, fmt } from '../api/client'
ec.use([
  LineChart,
  CustomChart,
  BarChart,
  ScatterChart,
  BoxplotChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  DataZoomComponent,
  MarkLineComponent,
  MarkAreaComponent,
  MarkPointComponent,
  CanvasRenderer,
])
type Entry =
  | number
  | null
  | number[]
  | {
      value: number | number[]
      name?: string
      selected?: boolean
      negative?: boolean
    }
export type Series = {
  name: string
  data: Entry[]
  observations?: {
    values: number[]
    unit: string
    lag?: { dates: string[]; shift: number; changes: boolean }
  }
  type?: 'line' | 'bar' | 'scatter' | 'boxplot'
  area?: boolean
  dash?: boolean
  colorToken?: `--${string}`
  symbolImage?: (name: string, color: string) => string
  outline?: number[][]
  symbolSize?: number
  step?: boolean
  marks?: (number | string)[]
  threshold?: number
  points?: number[]
  details?: (index: number) => { rows: [string, string][]; status?: string }
}
type ComparisonPoint = { seriesIndex: number; dataIndex: number; marker: string; value: number }
type Props = {
  title: string
  labels?: string[]
  series: Series[]
  compactLines?: boolean
  mini?: boolean
  lead?: boolean
  unit?: string
  onPick?: (i: number) => void
  zoomBothAxes?: boolean
  axisNames?: { x?: string; y?: string }
}
export function line(name: string, data: (number | null)[], area = false): Series {
  return { name, data, area }
}
function stripedArea(color: string) {
  const image = document.createElement('canvas')
  image.width = image.height = 9
  const ctx = image.getContext('2d')!
  ctx.fillStyle = color
  ctx.globalAlpha = 0.08
  ctx.fillRect(0, 0, 9, 9)
  ctx.globalAlpha = 0.35
  ctx.strokeStyle = color
  for (const x of [-9, 0, 9]) {
    ctx.moveTo(x, 9)
    ctx.lineTo(x + 9, 0)
  }
  ctx.stroke()
  return { image, repeat: 'repeat' }
}
// Выпуклая оболочка вокруг значков в экранных координатах.
// Отступ в пикселях сохраняется при масштабировании даже для группы из одного банка.
function clusterOutline(centers: number[][], radius: number) {
  const points = centers.flatMap(([x, y]) =>
    Array.from({ length: 24 }, (_, i) => {
      const angle = (i * Math.PI) / 12
      return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)]
    }),
  )
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  function half(sorted: number[][]) {
    const hull: number[][] = []
    for (const p of sorted) {
      while (hull.length >= 2) {
        const a = hull.at(-2)!,
          b = hull.at(-1)!
        if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0])) break
        hull.pop()
      }
      hull.push(p)
    }
    hull.pop()
    return hull
  }
  return half(points).concat(half(points.reverse()))
}

export function Chart({
  title,
  labels,
  series,
  compactLines,
  mini,
  lead,
  unit,
  onPick,
  zoomBothAxes,
  axisNames,
}: Props) {
  const canvas = useRef<HTMLDivElement>(null),
    chart = useRef<ec.ECharts>(null),
    dialog = useRef<HTMLDialogElement>(null)
  const [zoom, set] = useState(false)
  useEffect(() => {
    const el = canvas.current!,
      instance = ec.init(el, undefined, {
        height: el.clientHeight || 240,
        width: el.clientWidth || 300,
      })
    chart.current = instance
    const resize = new ResizeObserver(() => {
      if (el.clientWidth) instance.resize({ width: el.clientWidth, height: el.clientHeight })
    })
    resize.observe(el)
    return () => {
      resize.disconnect()
      instance.dispose()
    }
  }, [])
  useEffect(() => {
    const el = canvas.current!,
      c = chart.current!,
      css = getComputedStyle(el)
    const color = (token: string) => css.getPropertyValue(token).trim()
    const text = color('--text'),
      muted = color('--muted'),
      paper = color('--paper'),
      border = color('--border'),
      reference = color('--chart-reference')
    const colors = Array.from({ length: 5 }, (_, i) => color('--c' + i))
    const hatch = () => ({
      color: paper,
      dashArrayX: [1, 0],
      dashArrayY: [1.5, 5],
      rotation: -Math.PI / 4,
    })
    const symbols = ['circle', 'diamond', 'rect', 'triangle', 'roundRect']
    const strokes = ['solid', [10, 4], [3, 3], [12, 4, 2, 4], [6, 3, 2, 3]]
    const pointStyle = (point: Entry, s: Series, index: number) => {
      if (!point || typeof point !== 'object' || Array.isArray(point)) return point
      if (s.symbolImage && point.name) {
        return {
          ...point,
          symbol: 'image://' + s.symbolImage(point.name, colors[index]),
        }
      }
      if (s.type !== 'bar') return point
      return {
        value: point.value,
        itemStyle: {
          color: colors[point.negative ? 1 : 0],
          decal: point.selected ? hatch() : undefined,
          borderWidth: point.selected ? 2 : 0,
          borderColor: text,
        },
      }
    }
    const multi = series.length > 1 && !mini && !compactLines
    const box = series[0]?.type === 'boxplot'
    const threshold = series[0]?.threshold
    const bound = threshold
      ? Math.ceil(
          series[0].data.reduce<number>(
            (max, v) => (typeof v === 'number' ? Math.max(max, Math.abs(v) + 0.25) : max),
            threshold + 0.5,
          ),
        )
      : undefined
    const xName = axisNames?.x,
      yName = axisNames?.y
    const axisNameStyle = {
      color: text,
      fontSize: 12,
      fontWeight: 500,
      lineHeight: 16,
    }
    // При увеличении приближаем самую многочисленную группу по обеим осям.
    const dense = series.reduce<number[][]>(
      (best, s) => (s.outline && s.outline.length > best.length ? s.outline : best),
      [],
    )
    const zoomAxes = [0, 1].map((axis) => {
      const values = dense.map((p) => p[axis])
      const low = Math.min(...values),
        high = Math.max(...values)
      const pad = (high - low || Math.abs(low) || 1) * 0.18
      return {
        type: 'inside',
        filterMode: 'none',
        [axis ? 'yAxisIndex' : 'xAxisIndex']: 0,
        startValue: low - pad,
        endValue: high + pad,
      }
    })
    const format = (s: string) => (/^\d{4}-\d\d-\d\d$/.test(s) ? date(s) : s)
    const axis = {
      show: !mini,
      axisTick: { show: false },
      axisLine: { show: false, onZero: !axisNames },
      axisLabel: { color: muted, fontSize: 11, hideOverlap: true },
    }
    c.setOption(
      {
        color: lead ? [color('--second')] : colors,
        darkMode: css.colorScheme === 'dark',
        animationDuration: 240,
        animation: !matchMedia('(prefers-reduced-motion: reduce)').matches,
        textStyle: { fontFamily: 'Onest Variable, Arial', color: text },
        grid: mini
          ? { top: 5, left: 1, right: 1, bottom: 3 }
          : {
              top: 15,
              left: yName ? 39 + yName.split('\n').length * 16 : 22,
              right: 40,
              bottom: (multi ? 50 : 9) + (xName ? 10 + xName.split('\n').length * 16 : 0),
              containLabel: true,
            },
        legend: {
          show: multi,
          data: series.map((s) => s.name),
          type: 'scroll',
          bottom: 0,
          itemHeight: 10,
          itemWidth: 24,
          textStyle: { color: text, fontSize: 12 },
          inactiveColor: muted,
          pageTextStyle: { color: muted },
          pageIconColor: muted,
          pageIconInactiveColor: border,
        },
        tooltip: {
          trigger: labels && !box ? 'axis' : 'item',
          backgroundColor: paper,
          borderColor: border,
          borderRadius: 0,
          confine: true,
          appendToBody: false,
          renderMode: 'html',
          extraCssText: 'max-width:100%;white-space:normal',
          transitionDuration: 0,
          textStyle: { color: text },
          axisPointer: { type: 'line', lineStyle: { color: reference } },
          valueFormatter: (v: number) => fmt(v, 4),
          formatter: (params: any) => {
            const list = Array.isArray(params) ? params : [params],
              first = list[0]
            if (!first) return ''
            const heading = labels
              ? format(String(first.axisValue ?? labels[first.dataIndex] ?? ''))
              : first.name
            const details = series[first.seriesIndex]?.details?.(first.dataIndex)
            if (details) {
              const escape = ec.format.encodeHTML
              const rows = details.rows.map(([key, value]) =>
                `<span>${escape(key)}</span><strong>${escape(value)}</strong>`,
              )
              return `<div class="detail-tooltip">
                <b>${escape(box && labels ? labels[first.dataIndex] : heading)}</b>
                ${rows.join('')}
                ${details.status ? `<b>${escape(details.status)}</b>` : ''}
              </div>`
            }
            if (series[first.seriesIndex]?.observations) {
              const escape = ec.format.encodeHTML
              const lag = series[first.seriesIndex].observations?.lag
              const rows = list.map(({ seriesIndex, dataIndex, marker, value }: ComparisonPoint) => {
                const s = series[seriesIndex]
                const source = s.observations
                if (!source) return ''
                const actual = source.values[dataIndex]
                const stamp = source.lag
                  ? `<br><small>${escape(format(source.lag.dates[dataIndex]))}</small>`
                  : ''
                return `<span>${marker} ${escape(s.name)}${stamp}</span>
                  <span>${lag && value > 0 ? '+' : ''}${fmt(value, lag ? 2 : 4)}${lag ? ' σ' : ''}</span>
                  <strong>${fmt(actual, 8)} <span class="observation-unit">${escape(source.unit)}</span></strong>`
              })
              const caption = lag ? `Лаг ${lag.shift > 0 ? '+' : ''}${lag.shift}` : heading
              const column = lag ? (lag.changes ? 'Изменение' : 'Уровень') : title
              return `<div class="comparison-tooltip">
                <b>${escape(caption)}</b><small>${escape(column)}</small><small>Значение</small>
                ${rows.join('')}
              </div>`
            }
            return [
              heading,
              ...list
                .filter((p: any) => p.value != null)
                .map(
                  (p: any) =>
                    p.marker +
                    ' ' +
                    p.seriesName +
                    '  ' +
                    (Array.isArray(p.value)
                      ? p.value.map((x: number) => fmt(x, 4)).join(' / ')
                      : fmt(p.value, 4)) +
                    (unit ? ' ' + unit : ''),
                ),
            ].join('<br>')
          },
        },
        xAxis: {
          ...axis,
          name: xName,
          nameLocation: 'middle',
          nameGap: 27,
          nameTextStyle: axisNameStyle,
          type: labels ? 'category' : 'value',
          scale: true,
          data: labels,
          boundaryGap: zoomBothAxes ? ['7%', '7%'] : series.some((s) => s.type === 'bar') || box,
          axisLabel: {
            ...axis.axisLabel,
            formatter: (s: string) => format(String(s)),
            interval: 'auto',
          },
          splitLine: { show: false },
        },
        yAxis: {
          ...axis,
          min: bound ? -bound : undefined,
          max: bound,
          name: yName,
          nameLocation: 'middle',
          nameRotate: 90,
          nameGap: 52,
          nameTextStyle: axisNameStyle,
          type: 'value',
          scale: true,
          boundaryGap: zoomBothAxes ? ['9%', '9%'] : undefined,
          splitNumber: compactLines ? 2 : 4,
          axisLabel: { ...axis.axisLabel, formatter: (v: number) => fmt(v, 4) },
          splitLine: {
            lineStyle: { color: color('--row-border'), type: 'dashed' },
          },
        },
        dataZoom: !zoom
          ? []
          : zoomBothAxes && dense.length
            ? zoomAxes
            : [{ type: 'inside', filterMode: 'none', start: 40, end: 100 }],
        series: [
          ...series.map((s, index) => {
            const seriesColor = s.colorToken
              ? color(s.colorToken)
              : lead
                ? color('--second')
                : colors[index % colors.length]
            const slot = colors.indexOf(seriesColor)
            const marks = s.threshold ? [s.threshold, -s.threshold] : s.marks
            return {
              name: s.name,
              data:
                s.symbolImage || s.type === 'bar'
                  ? s.data.map((point) => pointStyle(point, s, index))
                  : s.data,
              type: s.type || 'line',
              symbol: s.symbolImage ? 'circle' : (symbols[slot] ?? 'circle'),
              showSymbol: labels?.length === 1 || !!(s.dash && labels && s.colorToken),
              symbolSize: s.symbolSize ?? (s.type === 'scatter' ? 9 : 5),
              step: s.step ? 'end' : false,
              sampling: s.type || s.step || s.points ? undefined : 'lttb',
              barMaxWidth: 56,
              lineStyle: {
                width: mini ? 1.8 : 2.4,
                type: s.dash ? 'dashed' : multi && labels && !s.colorToken ? strokes[slot] : 'solid',
              },
              color: seriesColor,
              itemStyle:
                s.type === 'boxplot'
                  ? { color: paper, borderColor: colors[0] }
                  : s.type === 'bar' && index % 2 === 1
                    ? { decal: hatch() }
                    : undefined,
              areaStyle: s.area ? { opacity: mini ? 0.11 : 0.08 } : undefined,
              markPoint: s.points
                ? {
                    symbol: 'diamond',
                    silent: true,
                    symbolSize: 12,
                    label: { show: false },
                    itemStyle: {
                      color: color('--chart-anomaly'),
                      borderColor: paper,
                      borderWidth: 1.5,
                    },
                    data: s.points.map((i) => ({ coord: [i, s.data[i]] })),
                  }
                : undefined,
              markArea:
                s.threshold && bound
                  ? {
                      silent: true,
                      z: 0,
                      itemStyle: {
                        color: stripedArea(color('--chart-anomaly')),
                      },
                      data: [
                        [{ yAxis: s.threshold }, { yAxis: bound }],
                        [{ yAxis: -bound }, { yAxis: -s.threshold }],
                      ],
                    }
                  : undefined,
              markLine: marks
                ? {
                    silent: true,
                    symbol: 'none',
                    label: { show: false },
                    lineStyle: {
                      color: s.threshold ? color('--chart-anomaly') : reference,
                    },
                    data: marks.map((v) => (typeof v === 'string' ? { xAxis: v } : { yAxis: v })),
                  }
                : undefined,
            }
          }),
          ...series.flatMap((s, i) => {
            const points = s.outline
            if (!points?.length) return []
            const color = colors[i % colors.length]
            return [
              {
                name: s.name,
                type: 'custom',
                silent: true,
                tooltip: { show: false },
                z: 1,
                clip: true,
                animation: false,
                data: [points[0]],
                renderItem: (_: unknown, api: { coord: (v: number[]) => number[] }) => ({
                  type: 'polygon',
                  shape: {
                    points: clusterOutline(
                      points.map((p) => api.coord(p)),
                      (s.symbolSize ?? 0) / 2 + 6,
                    ),
                  },
                  style: {
                    fill: color,
                    fillOpacity: 0.1,
                    stroke: color,
                    lineWidth: 1.8,
                  },
                }),
              },
            ]
          }),
        ],
      },
      true,
    )
    c.off('click')
    if (onPick) c.on('click', (p) => onPick(p.dataIndex))
  })
  function download() {
    const css = getComputedStyle(canvas.current!)
    const backgroundColor = css.getPropertyValue('--paper').trim()
    const bitmap = chart.current!.renderToCanvas({
      pixelRatio: 2,
      backgroundColor,
    })
    const out = document.createElement('canvas')
    out.width = bitmap.width
    out.height = bitmap.height + 146
    const ctx = out.getContext('2d')!
    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, out.width, out.height)
    ctx.fillStyle = css.getPropertyValue('--text').trim()
    ctx.font = 'bold 30px Arial'
    ctx.fillText(title, 28, 44, out.width - 56)
    ctx.drawImage(bitmap, 0, 66)
    ctx.font = '23px Arial'
    ctx.fillStyle = css.getPropertyValue('--muted').trim()
    const period = labels?.[0]?.match(/^\d{4}-/) ? ' · ' + date(labels[0]) + ' — ' + date(labels.at(-1)!) : ''
    ctx.fillText('Демонстрационные данные' + period, 28, out.height - 30, out.width - 56)
    save(out.toDataURL(), title + '.png')
  }
  const description = [
    title,
    axisNames?.x && 'Ось X. ' + axisNames.x,
    axisNames?.y && 'Ось Y. ' + axisNames.y,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <div className={mini ? 'mini' : 'chart'}>
      <div className="bar">
        {!mini && <h3>{title}</h3>}
        <div className="tools">
          {!mini && (
            <>
              <button
                title={zoom ? 'Сбросить масштаб' : 'Увеличить масштаб'}
                aria-pressed={zoom}
                onClick={() => set(!zoom)}
              >
                <Icon id={zoom ? 'reset' : 'zoom'} />
              </button>
              <button title="Скачать PNG" onClick={download}>
                <Icon id="download" />
              </button>
            </>
          )}
          <button title="Развернуть график" onClick={() => dialog.current?.showModal()}>
            <Icon id="expand" />
          </button>
        </div>
      </div>
      <div
        ref={canvas}
        className={axisNames ? 'plot plot-with-axis-names' : 'plot'}
        role="img"
        aria-label={description}
      />
      <dialog
        ref={dialog}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close()
        }}
      >
        <FullChart
          props={{
            title,
            labels,
            series,
            unit,
            onPick,
            zoomBothAxes,
            axisNames,
          }}
          dialog={dialog}
        />
      </dialog>
    </div>
  )
}
function FullChart({ props, dialog }: { props: Props; dialog: React.RefObject<HTMLDialogElement | null> }) {
  const [open, set] = useState(false)
  useEffect(() => {
    const el = dialog.current!,
      obs = new MutationObserver(() => set(el.open))
    obs.observe(el, { attributes: true, attributeFilter: ['open'] })
    return () => obs.disconnect()
  }, [])
  return open ? (
    <div className="full">
      <button className="close" title="Закрыть" onClick={() => dialog.current?.close()}>
        <Icon id="close" />
      </button>
      <Chart {...props} />
      <small>Демо-данные · {props.unit}</small>
    </div>
  ) : null
}
