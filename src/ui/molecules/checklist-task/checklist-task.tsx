import { Button } from '@/ui/atoms/button/button'
import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { Check } from 'lucide-react-native'
import { View } from 'react-native'
import { checkSize, styles, TASK_MARK_SIZE } from './checklist-task.styles'

interface TaskMarkProps {
  done: boolean
  /** Its box, in dp. */
  size?: number
  testID?: string
}

/** A ring for a task to do, a filled check for one that is done. The text beside it says the same. */
export function TaskMark({ done, size = TASK_MARK_SIZE, testID }: TaskMarkProps) {
  if (!done) {
    return (
      <View
        testID={testID}
        style={styles.ring(size)}
      />
    )
  }

  return (
    <View
      testID={testID}
      style={styles.markBox(size)}
    >
      <View style={styles.disc(size)}>
        <Icon
          icon={Check}
          color='surface1'
          size={checkSize(size)}
          strokeWidth={3}
        />
      </View>
    </View>
  )
}

export interface ChecklistTaskProps {
  title: string
  done: boolean
  /** How far it is: "1/2 reviewed". Not shown once it is done. */
  progress: string
  onStart: () => void
  /** The Start button gets `${testID}-start`, the mark `${testID}-mark`. */
  testID?: string
}

/** One task of the getting-started card (62): what to do and how far it is, with Start, or struck through and Done. */
export function ChecklistTask({ title, done, progress, onStart, testID }: ChecklistTaskProps) {
  return (
    <View
      testID={testID}
      // Done, the row is one stop for TalkBack. To do, it holds a button, so the texts are read one by one.
      accessible={done}
      accessibilityLabel={done ? `${title}, Done` : undefined}
      style={styles.task}
    >
      <TaskMark
        done={done}
        testID={testID ? `${testID}-mark` : undefined}
      />
      <View
        accessible={!done}
        style={styles.text}
      >
        <Text
          weight='medium'
          tone={done ? 'muted' : 'primary'}
          style={done ? styles.doneTitle : undefined}
        >
          {title}
        </Text>
        {done ? null : (
          <Text
            variant='meta'
            tone='subtle'
            style={styles.progress}
          >
            {progress}
          </Text>
        )}
      </View>
      {done ? (
        <Text
          variant='caption'
          weight='medium'
          tone='positive'
        >
          Done
        </Text>
      ) : (
        <Button
          testID={testID ? `${testID}-start` : undefined}
          kind='secondary'
          size='sm'
          label='Start'
          accessibilityLabel={`Start, ${title}`}
          onPress={onStart}
          style={styles.start}
        />
      )}
    </View>
  )
}
