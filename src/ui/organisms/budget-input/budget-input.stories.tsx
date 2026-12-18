import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { daysLeft, safePerDay } from '@/theme/pace'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { BudgetInput, perDayHint, type BudgetInputProps } from './budget-input'

// The budget sheet's line (06-Home-budget-sheet): what is left of the budget over the days left,
// with ₹38,420 spent. The sheet draws "the next 13 days"; today counts (daysLeft), so that is day 19 of 31.
const SHEET_MONTH = { spent: 38420, day: 19, daysInMonth: 31 }

function sheetHint(value: number): string {
  const perDay = Math.round(safePerDay({ ...SHEET_MONTH, budget: value }) ?? 0)
  const days = daysLeft(SHEET_MONTH)
  return `₹${perDay.toLocaleString('en-IN')} a day for the next ${days} days`
}

interface LiveBudgetInputProps extends Omit<BudgetInputProps, 'hint' | 'onValueChange'> {
  onValueChange?: (value: number) => void
}

// A BudgetInput that keeps its value, so the slider and the chips can be tried in every story.
function LiveBudgetInput({ value: initialValue, layout = 'page', onValueChange, ...props }: LiveBudgetInputProps) {
  const [value, setValue] = useState(initialValue)

  return (
    <BudgetInput
      {...props}
      layout={layout}
      value={value}
      hint={layout === 'page' ? perDayHint(value, 31) : sheetHint(value)}
      onValueChange={(next) => {
        setValue(next)
        onValueChange?.(next)
      }}
    />
  )
}

const meta = {
  title: 'Organisms/BudgetInput',
  component: LiveBudgetInput,
  args: {
    value: 60000,
    layout: 'page',
    testID: 'budget-input',
  },
  argTypes: {
    layout: { control: 'select', options: ['page', 'sheet'] },
    value: { control: { type: 'number', min: 10000, max: 200000, step: 2500 } },
  },
  // A new value from the controls starts the input again from it.
  render: (args) => (
    <LiveBudgetInput
      key={JSON.stringify(args)}
      {...args}
    />
  ),
} satisfies Meta<typeof LiveBudgetInput>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel; drag the slider or tap a preset. */
export const Playground: Story = {}

/** Onboarding's budget step (02-Onboarding-budget): the largest amount and a line about the month. */
export const Page: Story = { args: { layout: 'page' } }

/** The edit budget sheet on home (06-Home-budget-sheet): a smaller amount and what is left per day. */
export const Sheet: Story = { args: { layout: 'sheet' } }

/** The chip equal to the amount is selected. Between two presets, none is. */
export const Presets: Story = {
  render: () => (
    <StoryScroll>
      {[40000, 120000, 72500].map((value) => (
        <StorySection
          key={value}
          title={`₹${value.toLocaleString('en-IN')}`}
        >
          <LiveBudgetInput value={value} />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** The two ends of the slider. */
export const Ends: Story = {
  render: () => (
    <StoryScroll>
      {[10000, 200000].map((value) => (
        <StorySection
          key={value}
          title={`₹${value.toLocaleString('en-IN')}`}
        >
          <LiveBudgetInput value={value} />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

// The room the presets have in each story box: 300 is narrower than any phone's, so the four presets
// cannot fit in one row; 372 is the budget sheet's on a 412 dp screen (20 dp margins at each side).
const NARROW = 300
const SHEET_ON_412 = 372

/**
 * In a 300 dp box the four presets do not fit in one row, so they are two columns of equal width
 * (2 × 2, never 3 + 1), on both layouts (DESIGN-TODO item 9).
 */
export const Narrow: Story = {
  render: () => (
    <StoryScroll>
      {(['page', 'sheet'] as const).map((layout) => (
        <StorySection
          key={layout}
          title={`${layout} · ${NARROW} dp box`}
        >
          <View style={storyStyles.box(NARROW)}>
            <LiveBudgetInput
              value={60000}
              layout={layout}
            />
          </View>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** In a 372 dp box, the sheet's room on a 412 dp screen, the four presets fit in one row. */
export const OneRow: Story = {
  render: () => (
    <StoryScroll>
      {(['page', 'sheet'] as const).map((layout) => (
        <StorySection
          key={layout}
          title={`${layout} · ${SHEET_ON_412} dp box`}
        >
          {/* Scrolls sideways on a screen narrower than the box. */}
          <ScrollView horizontal>
            <View style={storyStyles.box(SHEET_ON_412)}>
              <LiveBudgetInput
                value={60000}
                layout={layout}
              />
            </View>
          </ScrollView>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

const BOX_EDGE = 1

const storyStyles = StyleSheet.create((theme) => ({
  // A box with the given width inside, outlined so its edges show.
  box: (width: number) => ({
    width: width + 2 * BOX_EDGE,
    borderWidth: BOX_EDGE,
    borderStyle: 'dashed',
    borderColor: theme.colors.lineSubtle,
  }),
}))
