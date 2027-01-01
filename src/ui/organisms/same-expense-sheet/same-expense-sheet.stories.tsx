import {
  SAME_AS_DELETED,
  SAME_AS_SMS,
  SAME_AS_TYPED,
  SAME_LONG,
  SAME_WITH_NO_MERCHANT,
  TYPED_WITH_RECEIPTS,
} from '@/gallery/sample-same-expense'
import type { SameExpenseQuestion } from '@/types/review-spend'
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { BehindSheets } from '@/ui/organisms/bottom-sheet/sheet-host'
import { receiptsNotKept, receiptsThatFit } from '@/utils/receipt/receipt-words'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { SameExpenseSheet } from './same-expense-sheet'

const noop = () => {}

const meta = {
  title: 'Organisms/SameExpenseSheet',
  component: SameExpenseSheet,
  args: { question: SAME_AS_TYPED, onAnswer: noop, onClose: noop },
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof SameExpenseSheet>

export default meta

type Story = StoryObj<typeof meta>

/** Open it and answer, or close it: the line says what happened. */
export const Playground: Story = {
  args: { question: null },
  render: function PlaygroundStory() {
    const [question, setQuestion] = useState<SameExpenseQuestion | null>(null)
    const [answer, setAnswer] = useState('Nothing saved')

    return (
      <BehindSheets>
        <Text>{answer}</Text>
        <Button
          label='Add'
          onPress={() => setQuestion(SAME_AS_TYPED)}
        />
        <SameExpenseSheet
          question={question}
          onAnswer={(choice) => {
            setAnswer(choice)
            setQuestion(null)
          }}
          onClose={() => setQuestion(null)}
        />
      </BehindSheets>
    )
  },
}

/** An expense the user typed in. */
export const Typed: Story = {}

/** One from another SMS, with its time, and a category picked on the card. */
export const FromSms: Story = { args: { question: SAME_AS_SMS } }

/** No merchant on either side. */
export const NoMerchant: Story = { args: { question: SAME_WITH_NO_MERCHANT } }

/** One the user deleted. */
export const Deleted: Story = { args: { question: SAME_AS_DELETED } }

/** An expense typed on New expense with two receipts, of which only one fits. */
export const WithReceipts: Story = {
  args: { question: TYPED_WITH_RECEIPTS, from: 'You typed', note: receiptsThatFit({ recorded: 4, added: 2 }) },
}

/** The same beside one that the user deleted: they go when it stays deleted. */
export const DeletedWithReceipts: Story = {
  args: {
    question: { ...TYPED_WITH_RECEIPTS, recorded: { ...TYPED_WITH_RECEIPTS.recorded, isDeleted: true } },
    from: 'You typed',
    note: receiptsNotKept(2),
  },
}

/** Long names and an amount in crores. */
export const Long: Story = { args: { question: SAME_LONG } }
