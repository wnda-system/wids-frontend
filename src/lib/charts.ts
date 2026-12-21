import type { EChartsOption } from 'echarts'
import type { Timeseries } from '@/api/types'
import { formatDateTime, formatTime } from './format'

interface TipParam {
  axisValue?: number | string
  marker?: string
  seriesName?: string
  value?: unknown
}

/** Line chart on a time axis, labelled in Asia/Bangkok. Optional highlighted window (epoch ms). */
export function timeseriesOption(
  ts: Timeseries,
  opts: { window?: [number, number]; legend?: boolean } = {},
): EChartsOption {
  const { window, legend = true } = opts
  return {
    tooltip: {
      trigger: 'axis',
      formatter: (raw: unknown) => {
        const params = (Array.isArray(raw) ? raw : [raw]) as TipParam[]
        const head = formatDateTime(Number(params[0]?.axisValue))
        const rows = params.map((p) => {
          const v = Array.isArray(p.value) ? (p.value[1] as number | null) : null
          return `${p.marker ?? ''}${p.seriesName}: <b>${v == null ? '-' : Number(v.toFixed(3))}</b>`
        })
        return [head, ...rows].join('<br/>')
      },
    },
    legend: legend ? { top: 0, type: 'scroll' } : undefined,
    dataZoom: [{ type: 'inside' }],
    grid: { left: 8, right: 12, top: legend ? 36 : 12, bottom: 8, containLabel: true },
    xAxis: { type: 'time', axisLabel: { formatter: (v: number) => formatTime(v) } },
    yAxis: { type: 'value', scale: true },
    series: ts.metrics.map((m, i) => ({
      name: m,
      type: 'line' as const,
      showSymbol: false,
      data: ts.points.map((p) => [Date.parse(p.t), p.values[m] ?? null]),
      ...(i === 0 && window
        ? {
            markArea: {
              silent: true,
              itemStyle: { color: 'rgba(239,68,68,0.12)' },
              data: [[{ xAxis: window[0] }, { xAxis: window[1] }]],
            },
          }
        : {}),
    })),
  }
}

const point = (ts: Timeseries, m: string): [number, number | null][] =>
  ts.points.map((p) => [Date.parse(p.t), p.values[m] ?? null])

function liveBase(): EChartsOption {
  return {
    tooltip: {
      trigger: 'axis',
      formatter: (raw: unknown) => {
        const params = (Array.isArray(raw) ? raw : [raw]) as TipParam[]
        const head = formatDateTime(Number(params[0]?.axisValue))
        const rows = params
          .filter((p) => p.seriesName)
          .map((p) => {
            const v = Array.isArray(p.value) ? (p.value[1] as number | null) : null
            return `${p.marker ?? ''}${p.seriesName}: <b>${v == null ? '-' : Number(v.toFixed(3))}</b>`
          })
        return [head, ...rows].join('<br/>')
      },
    },
    xAxis: { type: 'time', axisLabel: { formatter: (v: number) => formatTime(v) } },
    grid: { left: 8, right: 12, top: 32, bottom: 8, containLabel: true },
    legend: { top: 0 },
    yAxis: { type: 'value' },
    series: [],
  }
}

/** Stacked data / management / control frames per second, red bands where deauth > 0. */
export function trafficOption(ts: Timeseries): EChartsOption {
  const step = Math.max(1, ts.step) * 1000
  const bands = ts.points
    .filter((p) => (p.values.deauth ?? 0) > 0)
    .map((p) => {
      const t = Date.parse(p.t)
      return [{ xAxis: t }, { xAxis: t + step }] as [{ xAxis: number }, { xAxis: number }]
    })
  const names: [string, string][] = [['data', 'Data'], ['mgmt', 'Management'], ['ctrl', 'Control']]
  return {
    ...liveBase(),
    series: names.map(([m, label], i) => ({
      name: label,
      type: 'line' as const,
      stack: 'frames',
      areaStyle: { opacity: 0.45 },
      showSymbol: false,
      lineStyle: { width: 1 },
      data: point(ts, m),
      ...(i === 0 && bands.length
        ? { markArea: { silent: true, itemStyle: { color: 'rgba(239,68,68,0.45)' }, data: bands } }
        : {}),
    })),
  }
}

/** Model A score with a dashed threshold line. */
export function scoreOption(ts: Timeseries, threshold: number | null | undefined): EChartsOption {
  return {
    ...liveBase(),
    legend: undefined,
    series: [
      {
        name: 'Score',
        type: 'line' as const,
        showSymbol: false,
        lineStyle: { width: 1.5 },
        data: point(ts, 'a_score'),
        ...(threshold == null
          ? {}
          : {
              markLine: {
                silent: true,
                symbol: 'none',
                lineStyle: { type: 'dashed' as const, color: '#ef4444' },
                label: { formatter: `Threshold ${threshold.toFixed(2)}`, position: 'insideEndTop' as const },
                data: [{ yAxis: threshold }],
              },
            }),
      },
    ],
  }
}
