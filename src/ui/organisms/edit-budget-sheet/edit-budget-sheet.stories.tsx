import { Button } from '@/ui/atoms/button/button'
import { BehindSheets } from '@/ui/organisms/bottom-sheet/sheet-host'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { EditBudgetSheet } from './edit-budget-sheet'

const noop = () => {}

const meta = {
  title: 'Organisms/EditBudgetSheet',
  component: EditBudgetSheet,
  args: {
    visible: false,
    month: 'August',
    budget: 60000,
    spent: 38420,
    day: 18,
    daysInMonth: 31,
    onClose: noop,
    onSave: noop,
  },
  argTypes: { visible: { control: false }, budget: { control: false } },
} satisfies Meta<typeof EditBudgetSheet>

export default meta

type Story = StoryObj<typeof meta>

export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [visible, setVisible] = useState(args.visible)
    const [budget, setBudget] = useState(args.budget)

    return (
      <BehindSheets>
        <Button
          label={budget ? `Edit ${budget}` : 'Set a budget'}
          onPress={() => setVisible(true)}
        />
        <EditBudgetSheet
          {...args}
          visible={visible}
          budget={budget}
          onClose={() => setVisible(false)}
          onSave={setBudget}
        />
      </BehindSheets>
    )
  },
}

/** Open from the start, for the visual tests. */
export const Open: Story = { ...Playground, args: { visible: true } }

export const LastDay: Story = { ...Playground, args: { visible: true, day: 31 } }

/** No budget yet: the sheet starts at ₹60,000. */
export const NoBudget: Story = { ...Playground, args: { visible: true, budget: undefined } }

/** Spent more than the budget: nothing is left per day until it is raised. */
export const OverBudget: Story = { ...Playground, args: { visible: true, spent: 64300 } }
