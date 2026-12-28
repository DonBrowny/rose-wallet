import { Button } from '@/ui/atoms/button/button'
import { BehindSheets } from '@/ui/organisms/bottom-sheet/sheet-host'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { AddExpenseSheet } from './add-expense-sheet'

const noop = () => {}

const meta = {
  title: 'Organisms/AddExpenseSheet',
  component: AddExpenseSheet,
  args: { visible: false, onClose: noop, onTypeExpense: noop, onScanMessages: noop, onImportStatement: noop },
  argTypes: { visible: { control: false } },
} satisfies Meta<typeof AddExpenseSheet>

export default meta

type Story = StoryObj<typeof meta>

export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [visible, setVisible] = useState(args.visible)
    const close = () => setVisible(false)

    return (
      <BehindSheets>
        <Button
          label='Open the sheet'
          onPress={() => setVisible(true)}
        />
        <AddExpenseSheet
          visible={visible}
          onClose={close}
          onTypeExpense={close}
          onScanMessages={close}
          onImportStatement={close}
          waiting={args.waiting}
        />
      </BehindSheets>
    )
  },
}

/** Open from the start, for the visual tests. */
export const Open: Story = { ...Playground, args: { visible: true } }

/** Spends from an earlier scan wait for review. */
export const Waiting: Story = { ...Playground, args: { visible: true, waiting: 3 } }
