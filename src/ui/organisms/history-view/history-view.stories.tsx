import type { MonthTotal } from '@/types/expense'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { HistoryView } from './history-view'

const noop = () => {}

/** March to August 2026: [total, number of expenses]. */
function lastSix(...months: [number, number][]): MonthTotal[] {
  return months.map(([total, count], index) => ({ year: 2026, month: 2 + index, total, count }))
}

const NONE: [number, number] = [0, 0]

// The months of 09-History.
const DESIGN = lastSix([54200, 96], [61840, 104], [49300, 81], [58750, 99], [63120, 112], [38420, 34])

const meta = {
  title: 'Organisms/HistoryView',
  component: HistoryView,
  args: {
    now: new Date(2026, 7, 18, 9, 30),
    budget: 60000,
    totals: DESIGN,
    onBack: noop,
    onOpenMonth: noop,
    onRetry: noop,
    onExport: noop,
  },
  parameters: { controls: { include: ['budget', 'failed', 'isExporting'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='history-frame'
        style={{ height: 700 }}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof HistoryView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={{ flex: 1, width: 360 }}>
    <Story />
  </View>
)

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Six months against the budget (09). */
export const SixMonths: Story = {}

/** The first month with Rose: no average yet, one bar, and a line that says more will come. */
export const FirstMonth: Story = { args: { totals: lastSix(NONE, NONE, NONE, NONE, NONE, [38420, 34]) } }

/** Three months, with nothing spent in the one between. */
export const ThreeMonths: Story = { args: { totals: lastSix(NONE, NONE, NONE, [42000, 1], NONE, [38420, 34]) } }

/** No budget: only the amounts. */
export const NoBudget: Story = { args: { budget: undefined } }

/** This month is over the budget already. */
export const CurrentOver: Story = {
  args: { totals: lastSix([54200, 96], [61840, 104], [49300, 81], [60000, 99], [63120, 112], [66000, 71]) },
}

/** Large amounts on a phone 360 dp wide. */
export const LargeNarrow: Story = {
  args: {
    budget: 1500000,
    totals: lastSix([1254200, 960], [12345678, 1234], [493000, 81], [1587500, 99], [1631200, 112], [1384200, 34]),
  },
  decorators: [narrow],
}

/** The export runs (the share sheet is about to open, or open): the link reads "Exporting…" and does nothing. */
export const Exporting: Story = { args: { isExporting: true } }

/** Nothing spent in any of the six months. The note keeps the export: older expenses and money in may be there. */
export const Empty: Story = { args: { totals: lastSix(NONE, NONE, NONE, NONE, NONE, NONE) } }

/** Loading, once it has taken longer than 300 ms. (Before that, only the bar.) */
export const Loading: Story = { args: { totals: undefined, loadingDelay: 0 } }

/** The months could not be loaded. */
export const Failed: Story = { args: { totals: undefined, failed: true } }
