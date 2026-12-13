import { useEffect, useRef, useState } from 'react'
import * as ec from 'echarts/core'
import { LineChart, BarChart, ScatterChart, BoxplotChart } from 'echarts/charts'
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
  DataZoomComponent,
  MarkLineComponent,
  MarkPointComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { Icon, save } from './ui'
import { date, fmt } from '../api/client'
ec.use([
  LineChart,
  BarChart,
  ScatterChart,
  BoxplotChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  DataZoomComponent,
  MarkLineComponent,
  MarkPointComponent,
  CanvasRenderer,
])
type Entry =
  number | null | number[] | { value: number | number[]; name?: string; itemStyle?: { color: string } }
export type Series = {
  name: string
  data: Entry[]
  type?: 'line' | 'bar' | 'scatter' | 'boxplot'
  area?: boolean
  dash?: boolean
  colorToken?: `--${string}`
  symbolImage?: (name: string, color: string) => string
  symbolSize?: number
  step?: boolean
  marks?: (number | string)[]
  points?: number[]
}
type Props = {
  title: string
  labels?: string[]
  series: Series[]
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
export function Chart({ title, labels, series, mini, lead, unit, onPick, zoomBothAxes, axisNames }: Props) {
  const canvas = useRef<HTMLDivElement>(null),
    chart = useRef<ec.ECharts>(null),
    dialog = useRef<HTMLDialogElement>(null)
  const [zoom, set] = useState(false)
  useEffect(() => {
    const el = canvas.current!,
      instance = ec.init(el, undefined, { height: el.clientHeight || 240, width: el.clientWidth || 300 })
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
    const colors = Array.from({ length: 6 }, (_, i) => color('--c' + i))
    const multi = series.length > 1 && !mini
    const box = series[0]?.type === 'boxplot'
    const xName = axisNames?.x,
      yName = axisNames?.y
    const axisNameStyle = { color: text, fontSize: 12, fontWeight: 500, lineHeight: 16 }
    const zoomRange = zoomBothAxes ? { xAxisIndex: 0, yAxisIndex: 0, start: 0, end: 40 } : { start: 40, end: 100 }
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
          type: 'scroll',
          bottom: 0,
          itemHeight: 8,
          itemWidth: 16,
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
          boundaryGap: series.some((s) => s.type === 'bar') || box,
          axisLabel: { ...axis.axisLabel, formatter: (s: string) => format(String(s)), interval: 'auto' },
          splitLine: { show: false },
        },
        yAxis: {
          ...axis,
          name: yName,
          nameLocation: 'middle',
          nameRotate: 90,
          nameGap: 52,
          nameTextStyle: axisNameStyle,
          type: 'value',
          scale: true,
          splitNumber: 4,
          axisLabel: { ...axis.axisLabel, formatter: (v: number) => fmt(v, 4) },
          splitLine: { lineStyle: { color: color('--row-border'), type: 'dashed' } },
        },
        dataZoom: zoom ? [{ type: 'inside', filterMode: 'none', ...zoomRange }] : [],
        series: series.map((s, index) => ({
          name: s.name,
          data: s.symbolImage
            ? s.data.map((point) => {
                if (!point || typeof point !== 'object' || Array.isArray(point) || !point.name) return point
                return {
                  ...point,
                  symbol: 'image://' + s.symbolImage!(point.name, colors[index % colors.length]),
                }
              })
            : s.data,
          type: s.type || 'line',
          symbol: 'circle',
          showSymbol: labels?.length === 1,
          symbolSize: s.symbolSize ?? (s.type === 'scatter' ? 9 : 5),
          step: s.step ? 'end' : false,
          sampling: s.type || s.step || s.points ? undefined : 'lttb',
          barMaxWidth: 56,
          lineStyle: { width: mini ? 1.8 : 2.4, type: s.dash ? 'dashed' : 'solid' },
          color: s.colorToken && color(s.colorToken),
          itemStyle: s.type === 'boxplot' ? { color: paper, borderColor: colors[0] } : undefined,
          areaStyle: s.area ? { opacity: mini ? 0.11 : 0.08 } : undefined,
          markPoint: s.points
            ? {
                symbol: 'circle',
                symbolSize: 9,
                label: { show: false },
                itemStyle: { color: color('--chart-anomaly') },
                data: s.points.map((i) => ({ coord: [i, s.data[i]] })),
              }
            : undefined,
          markLine: s.marks
            ? {
                silent: true,
                symbol: 'none',
                label: { show: false },
                lineStyle: { color: reference },
                data: s.marks.map((v) => (typeof v === 'string' ? { xAxis: v } : { yAxis: v })),
              }
            : undefined,
        })),
      },
      true,
    )
    c.off('click')
    if (onPick) c.on('click', (p) => onPick(p.dataIndex))
  })
  function download() {
    const css = getComputedStyle(canvas.current!)
    const backgroundColor = css.getPropertyValue('--paper').trim()
    const bitmap = chart.current!.renderToCanvas({ pixelRatio: 2, backgroundColor })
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
  const description = [title, axisNames?.x && 'Ось X. ' + axisNames.x, axisNames?.y && 'Ось Y. ' + axisNames.y]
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
        <FullChart props={{ title, labels, series, unit, onPick, zoomBothAxes, axisNames }} dialog={dialog} />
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
