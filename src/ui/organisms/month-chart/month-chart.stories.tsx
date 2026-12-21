import { StoryScroll } from '@/gallery/story-layout'
import type { MonthTotal } from '@/types/expense'
import { summarizeHistory } from '@/utils/expense/month-history'
import type { Meta, StoryObj } from '@storybook/react-native'
import { MonthChart } from './month-chart'

/** Months up to August 2026. */
function months(totals: number[], budget?: number) {
  const input = totals.map((total, index): MonthTotal => ({
    year: 2026,
    month: 8 - totals.length + index,
    total,
    count: 1,
  }))
  return summarizeHistory(input, budget).months
}

const DESIGN = [54200, 61840, 49300, 58750, 63120, 38420]

const meta = {
  title: 'Organisms/MonthChart',
  component: MonthChart,
  args: { months: months(DESIGN, 60000), budget: 60000 },
  argTypes: { months: { control: false }, budget: { control: false } },
  decorators: [
    (Story) => (
      <StoryScroll>
        <Story />
      </StoryScroll>
    ),
  ],
} satisfies Meta<typeof MonthChart>

export default meta

type Story = StoryObj<typeof meta>

/** Six months, as on 09-History: two over the budget, the current one in the brand colour. */
export const Playground: Story = {}

/** One month far over the budget: its bar fills the chart, and the line comes down with the others. */
export const FarOver: Story = {
  args: { months: months([54200, 61840, 180000, 58750, 63120, 38420], 60000) },
}

/** The current month past the line: its bar would cover "BUDGET", so the legend alone names the line. */
export const CurrentOver: Story = {
  args: { months: months([54200, 61840, 49300, 58750, 63120, 66000], 60000) },
}

/** No budget: no line, and no month is over it. */
export const NoBudget: Story = { args: { months: months(DESIGN), budget: undefined } }

/** One month. */
export const OneMonth: Story = { args: { months: months([38420], 60000) } }

/** Three months, the one in the middle with nothing spent. */
export const ThreeMonths: Story = { args: { months: months([42000, 0, 38420], 60000) } }
