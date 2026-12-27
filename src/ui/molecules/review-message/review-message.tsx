import { Icon } from '@/ui/atoms/icon/icon'
import { MessageToken } from '@/ui/atoms/message-token/message-token'
import { Text } from '@/ui/atoms/text/text'
import { WidthRuler } from '@/ui/atoms/width-ruler/width-ruler'
import { fitsIn } from '@/utils/layout/fits-in'
import { measureNow } from '@/utils/layout/measure-now'
import { ChevronDown, ChevronUp } from 'lucide-react-native'
import { useLayoutEffect, useRef, useState, type ComponentRef } from 'react'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { MESSAGE_CHEVRON_SIZE, styles } from './review-message.styles'

export interface ReviewMessageProps {
  message: string
  /** The whole message shows, not only its first line. */
  isOpen: boolean
  onToggle: () => void
  /** What was measured gets `${testID}-room` and `${testID}-ruler`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * The first line of a bank's message, cut with "…". A tap shows all of it in place, and another folds it again. A
 * message that fits on the line is only text: a button would have nothing to open. Key it by the message, because what
 * was measured belongs to that one.
 */
export function ReviewMessage({ message, isOpen, onToggle, testID, style }: ReviewMessageProps) {
  const whole = message.trim()
  const [firstLine] = whole.split(/\s*\n/)
  const isOneLine = firstLine === whole
  const [room, setRoom] = useState(0)
  const [width, setWidth] = useState(0)
  const roomRef = useRef<ComponentRef<typeof View>>(null)
  const isWhole = isOneLine && room > 0 && width > 0 && fitsIn(width, room)

  // Before the first frame is drawn, so that no chevron shows for a moment first.
  useLayoutEffect(() => {
    measureNow(roomRef.current, (box) => setRoom(box.width))
  })

  const content = (
    <View
      ref={roomRef}
      testID={testID && `${testID}-room`}
      onLayout={(event) => setRoom(event.nativeEvent.layout.width)}
      // The button speaks for it: the open message would be a second TalkBack stop.
      importantForAccessibility={isWhole ? undefined : 'no-hide-descendants'}
      style={styles.row(isOpen)}
    >
      <View style={styles.text}>
        {isOpen && !isWhole ? (
          <MessageToken
            parts={[{ text: whole }]}
            well={false}
          />
        ) : (
          <Text
            variant='mono'
            tone='subtle'
            numberOfLines={1}
          >
            {isOneLine ? whole : `${firstLine}…`}
          </Text>
        )}
      </View>
      {isWhole ? null : (
        <View style={styles.chevron(isOpen)}>
          <Icon
            icon={isOpen ? ChevronUp : ChevronDown}
            color='iconSubtle'
            size={MESSAGE_CHEVRON_SIZE}
          />
        </View>
      )}
      <WidthRuler
        testID={testID && `${testID}-ruler`}
        onWidth={setWidth}
      >
        <Text variant='mono'>{firstLine}</Text>
      </WidthRuler>
    </View>
  )

  if (isWhole) {
    return (
      <View
        testID={testID}
        style={[styles.well(false), style]}
      >
        {content}
      </View>
    )
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={`Message, ${isOpen ? whole : firstLine}`}
      accessibilityState={{ expanded: isOpen }}
      onPress={onToggle}
      style={({ pressed }) => [styles.well(pressed), style]}
    >
      {content}
    </Pressable>
  )
}
