import { EXPENSE_TOUR_THRESHOLD, PATTERN_TOUR_THRESHOLD } from '@/constants/tour'
import { Button } from '@/ui/atoms/button/button'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { ChecklistTask, TaskMark } from '@/ui/molecules/checklist-task/checklist-task'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { DONE_MARK_SIZE, styles } from './getting-started-card.styles'

export interface GettingStartedCardProps {
  formatsReviewed: number
  expensesAdded: number
  onStartFormats: () => void
  onStartExpenses: () => void
  onSkip: () => void
  /** Close, once both tasks are done. */
  onClose: () => void
  /** The tasks get `${testID}-formats` and `${testID}-expenses`, the buttons `${testID}-skip` and `${testID}-close`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** Home's getting-started card: two tasks with their progress and Skip tour (62), then All done with Close (65). */
export function GettingStartedCard({
  formatsReviewed,
  expensesAdded,
  onStartFormats,
  onStartExpenses,
  onSkip,
  onClose,
  testID,
  style,
}: GettingStartedCardProps) {
  const formatsDone = formatsReviewed >= PATTERN_TOUR_THRESHOLD
  const expensesDone = expensesAdded >= EXPENSE_TOUR_THRESHOLD
  const child = (name: string) => (testID ? `${testID}-${name}` : undefined)

  if (formatsDone && expensesDone) {
    return (
      <Surface
        testID={testID}
        style={[styles.card, style]}
      >
        <View style={styles.done}>
          <TaskMark
            done
            size={DONE_MARK_SIZE}
          />
          <View
            accessible
            style={styles.doneText}
          >
            <Text weight='semibold'>All done!</Text>
            <Text
              variant='meta'
              tone='muted'
              style={styles.doneLine}
            >
              You are ready to start tracking your finances.
            </Text>
          </View>
          <Button
            testID={child('close')}
            kind='ghost'
            size='sm'
            label='Close'
            onPress={onClose}
            style={styles.close}
          />
        </View>
      </Surface>
    )
  }

  return (
    <Surface
      testID={testID}
      style={[styles.card, style]}
    >
      <View style={styles.head}>
        <Text
          weight='semibold'
          accessibilityRole='header'
        >
          Getting started
        </Text>
        <Text
          testID={child('count')}
          variant='meta'
          tone='subtle'
        >
          {`${Number(formatsDone) + Number(expensesDone)} of 2 done`}
        </Text>
      </View>
      <Text
        variant='meta'
        tone='muted'
        style={styles.text}
      >
        Two quick things to set Rose up.
      </Text>
      <ChecklistTask
        testID={child('formats')}
        title={`Review ${PATTERN_TOUR_THRESHOLD} message formats`}
        done={formatsDone}
        progress={`${formatsReviewed}/${PATTERN_TOUR_THRESHOLD} reviewed`}
        onStart={onStartFormats}
      />
      <ChecklistTask
        testID={child('expenses')}
        title={`Add ${EXPENSE_TOUR_THRESHOLD} expenses`}
        done={expensesDone}
        progress={`${expensesAdded}/${EXPENSE_TOUR_THRESHOLD} added`}
        onStart={onStartExpenses}
      />
      <View style={styles.foot}>
        <TextButton
          testID={child('skip')}
          tone='muted'
          label='Skip tour'
          onPress={onSkip}
        />
      </View>
    </Surface>
  )
}
