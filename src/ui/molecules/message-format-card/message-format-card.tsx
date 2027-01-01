import type { MessageFormat } from '@/types/message-format'
import { Icon } from '@/ui/atoms/icon/icon'
import { MessageToken } from '@/ui/atoms/message-token/message-token'
import { StatusPill, STATUS_LABELS } from '@/ui/atoms/status-pill/status-pill'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { countLabel } from '@/utils/message-format/count-label'
import { formatMessageDates } from '@/utils/message-format/format-dates'
import { FORMAT_STATUS } from '@/utils/message-format/format-filter'
import { formatHeading } from '@/utils/message-format/format-kind'
import { templateParts } from '@/utils/message-format/template-parts'
import { CircleAlert, MessageSquareText } from 'lucide-react-native'
import type { ComponentRef, Ref } from 'react'
import { Pressable, View } from 'react-native'
import { COUNT_ICON_SIZE, FORMAT_ICON_SIZE, styles } from './message-format-card.styles'

/** The line of a format in use that no longer reads its newest messages (#283). */
export const STOPPED_LINE = 'Can’t read its newest messages'

export interface MessageFormatCardProps {
  /** The card, to measure it: the tour points at the first one. */
  ref?: Ref<ComponentRef<typeof View>>
  format: MessageFormat
  now: Date
  onPress: () => void
  /** The card gets `${testID}-card`, the message `${testID}-message`, the line under it `${testID}-line`. */
  testID?: string
}

/**
 * A message format in the list (16): its kind, its status, who sends it and how many messages it has. One that needs
 * review shows its latest message, the others their template. One in use that no longer reads its newest messages says
 * so in the line under the message (#283). TalkBack reads the card as one button.
 */
export function MessageFormatCard({ ref, format, now, onPress, testID }: MessageFormatCardProps) {
  const status = FORMAT_STATUS[format.status]
  const { title, icon, sender } = formatHeading(format)
  const example = status === 'needsReview' ? format.example : undefined
  const parts = example ? [{ text: example }] : templateParts(format.template)
  const dates = format.from && format.to && formatMessageDates(format.from, format.to, now)
  const summary = [sender, countLabel(format.messages, 'message'), dates].filter(Boolean).join(' · ')
  // In use, and the bank changed its words (#283): the line under the message says so in place of the count.
  const isStopped = status === 'inUse' && !!format.stoppedReading
  const line = isStopped ? STOPPED_LINE : summary

  return (
    <Pressable
      ref={ref}
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={[title, STATUS_LABELS[status], line, parts.map(({ text }) => text).join('')].join(', ')}
      onPress={onPress}
    >
      {/* The button speaks for its content: the message would be a second TalkBack stop. */}
      {({ pressed }) => (
        <View
          importantForAccessibility='no-hide-descendants'
          accessibilityElementsHidden
        >
          <Surface
            testID={testID ? `${testID}-card` : undefined}
            style={styles.card(status, pressed)}
          >
            <View style={styles.head}>
              <View style={styles.tile}>
                <Icon
                  icon={icon}
                  size={FORMAT_ICON_SIZE}
                  color='brandLink'
                />
              </View>
              <Text
                weight='medium'
                numberOfLines={1}
                style={styles.title}
              >
                {title}
              </Text>
              <StatusPill status={status} />
            </View>
            <MessageToken
              testID={testID ? `${testID}-message` : undefined}
              parts={parts}
              template={!example}
              style={styles.message}
            />
            <View
              testID={testID ? `${testID}-line` : undefined}
              style={styles.foot}
            >
              <Icon
                icon={isStopped ? CircleAlert : MessageSquareText}
                size={COUNT_ICON_SIZE}
                color={isStopped ? 'warningIcon' : 'iconSubtle'}
              />
              <Text
                variant='meta'
                tone={isStopped ? 'warning' : 'subtle'}
                style={styles.count}
              >
                {line}
              </Text>
            </View>
          </Surface>
        </View>
      )}
    </Pressable>
  )
}
