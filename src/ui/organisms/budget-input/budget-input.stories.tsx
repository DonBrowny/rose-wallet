import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { safePerDay } from '@/theme/pace'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { BudgetInput, perDayHint, type BudgetInputProps } from './budget-input'

// The budget sheet's line (06-Home-budget-sheet): what is left of the budget over the 13 days left,
// with ₹38,420 spent.
function sheetHint(value: number): string {
  const perDay = Math.round(safePerDay({ spent: 38420, budget: value, daysLeft: 13 }) ?? 0)
  return `₹${perDay.toLocaleString('en-IN')} a day for the next 13 days`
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
