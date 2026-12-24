import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { PaceState } from '@/theme/pace'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { ScrollView, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { BudgetGauge, type BudgetGaugeProps } from './budget-gauge'

const meta = {
  title: 'Organisms/BudgetGauge',
  component: BudgetGauge,
  args: {
    spent: 38420,
    budget: 60000,
    day: 18,
    daysInMonth: 31,
  },
  argTypes: {
    spent: { control: { type: 'number', min: 0, step: 500 } },
    budget: { control: { type: 'number', min: 0, step: 2500 } },
    day: { control: { type: 'range', min: 1, max: 31, step: 1 } },
    daysInMonth: { control: { type: 'select' }, options: [28, 29, 30, 31] },
  },
} satisfies Meta<typeof BudgetGauge>

export default meta

type Story = StoryObj<typeof meta>

// The months of design-handoff/html/screens/21-Hero-states.html and 25-Home-over.html: a ₹60,000
// budget, day 18 of 31. The fresh month is 23-Home-empty's: day 1 of September (30 days).
const MONTHS: Record<PaceState, BudgetGaugeProps> = {
  fresh: { spent: 0, budget: 60000, day: 1, daysInMonth: 30 },
  under: { spent: 28900, budget: 60000, day: 18, daysInMonth: 31 },
  on: { spent: 34900, budget: 60000, day: 18, daysInMonth: 31 },
  ahead: { spent: 42800, budget: 60000, day: 18, daysInMonth: 31 },
  over: { spent: 64300, budget: 60000, day: 18, daysInMonth: 31 },
}

const states = Object.keys(MONTHS) as PaceState[]

/** Change the month in the controls panel. */
export const Playground: Story = {}

/** The five pace states, in the order a month can pass through them. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      {states.map((state) => (
        <StorySection
          key={state}
          title={state}
        >
          <BudgetGauge {...MONTHS[state]} />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** Day 1: an empty arc, no tick, and the days left in the pill. */
export const Fresh: Story = { args: MONTHS.fresh }
/** Below the pace line by more than 2 % of the budget. */
export const Under: Story = { args: MONTHS.under }
/** The tip of the arc sits on the tick. */
export const On: Story = { args: MONTHS.on }
/** Past the tick: the tip of the arc and the pill turn warning. */
export const Ahead: Story = { args: MONTHS.ahead }
/** The budget is gone: the whole arc in danger, a dot at its end, the amount in danger. */
export const Over: Story = { args: MONTHS.over }

/** The pencil after the budget opens the budget sheet on home (04-Home, 25-Home-over). */
export const EditBudget: Story = {
  args: { ...MONTHS.ahead, spent: 38420, onEditBudget: () => {} },
}

// The longest pill with a six-digit budget: on a 360 dp screen the ends would run into the pill.
const LONG_PILL: BudgetGaugeProps = { spent: 0, budget: 120000, day: 1, daysInMonth: 30 }

/**
 * The gauge on a 360, 393 (Pixel 4a) and 412 dp wide screen, inside the home screen's 20 dp margins:
 * the ahead month, then a fresh month with a ₹1,20,000 budget. At 360 dp the second drops ₹0 and the
 * budget below its pill, where they would run into it. Scroll sideways for the widest.
 */
export const Widths: Story = {
  render: () => (
    <StoryScroll>
      {[360, 393, 412].map((screen) => (
        <StorySection
          key={screen}
          title={`${screen} dp screen`}
        >
          <ScrollView horizontal>
            <View style={storyStyles.screen(screen)}>
              <BudgetGauge {...MONTHS.ahead} />
              <BudgetGauge {...LONG_PILL} />
            </View>
          </ScrollView>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** A fresh month with a ₹1,20,000 budget, at the width of the screen: the longest pill. */
export const LongPill: Story = { args: LONG_PILL }

/**
 * The tick moves with the day. Its label shows from 10 % to 90 % of the month, and only where it fits
 * inside the gauge: on a 393 dp screen days 4 and 27 have no label.
 */
export const Tick: Story = {
  render: () => (
    <StoryScroll>
      {[4, 10, 24, 27, 28].map((day) => (
        <StorySection
          key={day}
          title={`day ${day} of 31`}
        >
          <BudgetGauge
            spent={Math.round((60000 * day) / 31)}
            budget={60000}
            day={day}
            daysInMonth={31}
          />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

// In crores, where the whole amount stops fitting at 360 dp, the last one before a crore, and hundreds of crores.
const LONG = [11111111, 1234567, 9999999, 1234567890]

function LongMonths({ amounts = LONG }: { amounts?: number[] }) {
  return amounts.map((spent) => (
    <BudgetGauge
      key={spent}
      {...MONTHS.over}
      spent={spent}
    />
  ))
}

/**
 * Amounts that may be too long for the room inside the arc: in full where they fit, or else short, rounded down. The
 * fonts differ, so ₹12,34,567 can fit in one theme and not in another. The pill always has the exact figure.
 */
export const LongAmounts: Story = {
  render: () => (
    <StoryScroll>
      <LongMonths />
    </StoryScroll>
  ),
}

/** The same on a 360 dp screen. */
export const LongAmountsNarrow: Story = {
  render: () => (
    <StoryScroll>
      <View style={storyStyles.screen(360)}>
        <LongMonths />
      </View>
    </StoryScroll>
  ),
}

/**
 * The narrowest phone, 320 dp: there even the short form of hundreds of crores is too long for the arc, and gets
 * smaller. ₹1.11 Cr still fits.
 */
export const LongAmountsShrunk: Story = {
  render: () => (
    <StoryScroll>
      <View style={storyStyles.screen(320)}>
        <LongMonths amounts={[1234567890, 123456789012, 11111111]} />
      </View>
    </StoryScroll>
  ),
}

/** No budget: the gauge draws nothing. Home shows the "Set a monthly budget" card instead. */
export const NoBudget: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='budget null'>
        <BudgetGauge
          spent={38420}
          budget={null}
          day={18}
          daysInMonth={31}
        />
        <Text
          variant='caption'
          tone='muted'
        >
          Nothing above this line.
        </Text>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  // A screen of the given width, with home's 20 dp side margins.
  screen: (width: number) => ({
    width,
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.lg,
  }),
}))
