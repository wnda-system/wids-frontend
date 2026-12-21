import ReactEChartsCore from 'echarts-for-react/lib/core'
import * as echarts from 'echarts/core'
import { BarChart, LineChart } from 'echarts/charts'
import {
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsOption } from 'echarts'
import { useTheme } from '@/lib/theme'

echarts.use([
  BarChart,
  LineChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  MarkAreaComponent,
  MarkLineComponent,
  CanvasRenderer,
])

type AxisOpt = Record<string, unknown>

function styleAxis(axis: unknown, c: ReturnType<typeof colors>): unknown {
  const one = (a: AxisOpt): AxisOpt => ({
    ...a,
    axisLine: { lineStyle: { color: c.line } },
    splitLine: { lineStyle: { color: c.grid }, ...((a.splitLine as AxisOpt) ?? {}) },
    axisLabel: { color: c.text, ...((a.axisLabel as AxisOpt) ?? {}) },
  })
  if (Array.isArray(axis)) return axis.map((a) => one(a as AxisOpt))
  return axis ? one(axis as AxisOpt) : axis
}

function colors(dark: boolean) {
  return dark
    ? { text: '#8a9bb0', line: '#223040', grid: '#18232f' }
    : { text: '#5b6b7f', line: '#d9e0e8', grid: '#e8edf2' }
}

export function Chart({ option, height = 220 }: { option: EChartsOption; height?: number }) {
  const { theme } = useTheme()
  const c = colors(theme === 'dark')
  const merged = {
    backgroundColor: 'transparent',
    textStyle: { color: c.text, fontSize: 11 },
    animation: false,
    grid: { left: 8, right: 12, top: 28, bottom: 8, containLabel: true },
    legend: option.legend ? { textStyle: { color: c.text }, ...(option.legend as AxisOpt) } : undefined,
    ...option,
    ...(option.legend ? { legend: { textStyle: { color: c.text }, ...(option.legend as AxisOpt) } } : {}),
    xAxis: styleAxis(option.xAxis, c),
    yAxis: styleAxis(option.yAxis, c),
  } as EChartsOption
  return (
    <ReactEChartsCore
      echarts={echarts}
      option={merged}
      notMerge
      style={{ height, width: '100%' }}
      opts={{ renderer: 'canvas' }}
    />
  )
}
