import { useTapPause } from '@/hooks/use-tap-pause'
import type { SameExpenseChoice, SameExpenseQuestion } from '@/types/review-spend'
import { Text } from '@/ui/atoms/text/text'
import { DuplicateSides, type ComparedSide } from '@/ui/molecules/duplicate-sides/duplicate-sides'
import { BottomSheet } from '@/ui/organisms/bottom-sheet/bottom-sheet'
import { formatClock } from '@/utils/date/format-clock'
import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { sameExpenseLine, spendMerchant } from '@/utils/expense/same-expense-line'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { useEffect, useState } from 'react'
import { Keyboard } from 'react-native'
import { styles } from './same-expense-sheet.styles'

export interface SameExpenseSheetProps {
  /** Opens the sheet; null closes it. */
  question: SameExpenseQuestion | null
  onAnswer: (choice: SameExpenseChoice) => void
  /** A swipe down, a tap outside or Android's Back: the spend is not added. */
  onClose: () => void
}

const money = (amount: number) => formatCurrency(amount, !Number.isInteger(amount))
const day = (date: Date) => formatDayMonthYear(date, false)

function toSides({ spend, recorded }: SameExpenseQuestion): [ComparedSide, ComparedSide] {
  // Two equal payments on one day differ only by their time. Only an SMS tells it.
  const withTime = (date: Date) => `${day(date)}, ${formatClock(date)}`
  return [
    {
      title: 'This SMS',
      merchant: spendMerchant(spend.merchant),
      amount: money(spend.amount),
      date: withTime(spend.date),
    },
    {
      title: recorded.isDeleted ? 'Deleted in Rose' : 'In Rose',
      merchant: recorded.merchant,
      amount: money(recorded.amount),
      date: recorded.source === 'sms' ? withTime(recorded.date) : day(recorded.date),
      source: recorded.source,
    },
  ]
}

/**
 * "Already recorded?": a spend the user adds beside the expense in Rose it may be. Each button answers, and nothing is
 * saved before that. One they deleted can stay deleted, or the spend is added as new.
 */
export function SameExpenseSheet({ question, onAnswer, onClose }: SameExpenseSheetProps) {
  // What it asked stays in the sheet while it slides away.
  const [shown, setShown] = useState(question)
  if (question && question !== shown) setShown(question)
  const isDeleted = shown?.recorded.isDeleted ?? false
  const isOpen = question !== null

  // Add can be tapped with the search of the categories in use.
  useEffect(() => {
    if (isOpen) Keyboard.dismiss()
  }, [isOpen])

  // Its buttons slide in over Skip and Add: the second tap of a double tap on Add is no answer.
  const isSettled = useTapPause(question ? `asks-${question.recorded.id}` : 'closed')
  const same = { testID: 'same-expense-same', onPress: () => isSettled() && onAnswer('same') }
  const isNew = { testID: 'same-expense-new', label: 'Add as new', onPress: () => isSettled() && onAnswer('new') }

  return (
    <BottomSheet
      testID='same-expense-sheet'
      visible={isOpen}
      onClose={onClose}
      title='Already recorded?'
      scrollable
      actions={
        isDeleted
          ? { secondary: { ...same, label: 'Leave it deleted' }, primary: isNew }
          : { secondary: isNew, primary: { ...same, label: 'Same expense' } }
      }
    >
      {shown ? (
        <>
          <DuplicateSides
            sides={toSides(shown)}
            merchantLines={2}
          />
          {isDeleted ? null : (
            <Text
              testID='same-expense-line'
              variant='caption'
              tone='muted'
              paragraph
              style={styles.line}
            >
              {sameExpenseLine(shown)}
            </Text>
          )}
        </>
      ) : null}
    </BottomSheet>
  )
}
