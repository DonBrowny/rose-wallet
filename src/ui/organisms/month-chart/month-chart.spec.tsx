import { talkBackStops } from '@/test-utils/talkback'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import * as stories from './month-chart.stories'
import { chartScale } from './month-chart.styles'

const { Playground, FarOver, CurrentOver, NoBudget, OneMonth, ThreeMonths } = composeStories(stories)

const hidden = { includeHiddenElements: true }

function bars() {
  return screen
    .getAllByTestId(/^chart-bar-/, hidden)
    .map((bar) => StyleSheet.flatten(bar.props.style) as { height: number; backgroundColor: string })
}

describe('chartScale', () => {
  it('puts the budget line 97 up, with the bars on the same scale', () => {
    expect(chartScale([54200, 61840, 49300, 58750, 63120, 38420], 60000)).toEqual({
      heights: [88, 100, 80, 95, 102, 62],
      line: 97,
    })
  })

  it('brings the line down when a month would leave the chart', () => {
    expect(chartScale([30000, 120000], 60000)).toEqual({ heights: [29, 116], line: 58 })
  })

  it('measures the bars against the highest month without a budget', () => {
    expect(chartScale([500, 1000], undefined)).toEqual({ heights: [49, 97], line: null })
  })

  it('draws nothing for months with nothing spent', () => {
    expect(chartScale([0, 0], undefined)).toEqual({ heights: [0, 0], line: null })
    expect(chartScale([0], 60000)).toEqual({ heights: [0], line: 97 })
  })
})

describe('MonthChart', () => {
  it('draws the months over budget in danger, the current one in brand and the rest neutral', async () => {
    await render(<Playground testID='chart' />)

    const { surface2, dangerFill, brand } = light.colors
    expect(bars().map(({ backgroundColor }) => backgroundColor)).toEqual([
      surface2,
      dangerFill,
      surface2,
      surface2,
      dangerFill,
      brand,
    ])
    expect(screen.getByTestId('chart-line', hidden)).toHaveStyle({ bottom: 97 })
    expect(screen.getByText('Budget', hidden)).toBeTruthy()
    expect(screen.getByText('Bars past the line went over budget', hidden)).toBeTruthy()
    expect(screen.queryByText('Each new month adds a bar, up to six', hidden)).toBeNull()
  })

  it('names each month under its bar', async () => {
    await render(<Playground />)

    for (const month of ['Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug']) {
      expect(screen.getByText(month, hidden)).toBeTruthy()
    }
  })

  it.each(Object.entries({ Playground, OneMonth }))(
    'is hidden from TalkBack, with the lines that explain it: %s',
    async (_, Story) => {
      await render(<Story />)

      expect(talkBackStops(screen.container)).toEqual([])
    }
  )

  it('keeps every bar inside the chart', async () => {
    await render(<FarOver testID='chart' />)

    expect(Math.max(...bars().map(({ height }) => height))).toBe(116)
  })

  it('keeps the current month in brand past the line, and drops the label its bar would cover', async () => {
    await render(<CurrentOver testID='chart' />)

    expect(bars()[5].backgroundColor).toBe(light.colors.brand)
    expect(screen.queryByText('Budget', hidden)).toBeNull()
    expect(screen.getByText('Bars past the line went over budget', hidden)).toBeTruthy()
  })

  it('has no line, label, legend or danger bar without a budget', async () => {
    await render(<NoBudget testID='chart' />)

    expect(screen.queryByTestId('chart-line', hidden)).toBeNull()
    expect(screen.queryByText('Budget', hidden)).toBeNull()
    expect(screen.queryByText('Bars past the line went over budget', hidden)).toBeNull()
    expect(bars().some(({ backgroundColor }) => backgroundColor === light.colors.dangerFill)).toBe(false)
  })

  it.each([
    ['one month', OneMonth, 1],
    ['three months', ThreeMonths, 3],
  ])('draws a bar only for the months there are, and says so, with %s', async (_, Story, count) => {
    await render(<Story testID='chart' />)

    expect(bars()).toHaveLength(count)
    expect(screen.getByText('Each new month adds a bar, up to six', hidden)).toBeTruthy()
  })
})
