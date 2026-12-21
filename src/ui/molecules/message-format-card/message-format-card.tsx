import type { MessageFormat } from '@/types/message-format'
import { Icon } from '@/ui/atoms/icon/icon'
import { MessageToken } from '@/ui/atoms/message-token/message-token'
import { StatusPill, STATUS_LABELS } from '@/ui/atoms/status-pill/status-pill'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { countLabel } from '@/utils/message-format/count-label'
import { formatMessageDates } from '@/utils/message-format/format-dates'
import { FORMAT_STATUS } from '@/utils/message-format/format-filter'
import { formatKind, type FormatKind } from '@/utils/message-format/format-kind'
import { senderName } from '@/utils/message-format/sender-name'
import { templateParts } from '@/utils/message-format/template-parts'
import {
  ArrowDownLeft,
  Banknote,
  CreditCard,
  Forward,
  MessageSquareText,
  ReceiptText,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native'
import { Pressable, View } from 'react-native'
import { COUNT_ICON_SIZE, FORMAT_ICON_SIZE, styles } from './message-format-card.styles'

const KIND_ICONS: Record<FormatKind, LucideIcon> = {
  sent: Forward,
  received: ArrowDownLeft,
  card: CreditCard,
  cash: Banknote,
  wallet: Wallet,
  bill: ReceiptText,
}

export interface MessageFormatCardProps {
  format: MessageFormat
  now: Date
  onPress: () => void
  /** The card gets `${testID}-card`, the message `${testID}-message`. */
  testID?: string
}

/**
 * A message format in the list (16): who sends it, its status, and how many messages it has. One that needs
 * review shows its latest message, the others their template. TalkBack reads the card as one button.
 */
export function MessageFormatCard({ format, now, onPress, testID }: MessageFormatCardProps) {
  const status = FORMAT_STATUS[format.status]
  const name = senderName(format.sender)
  const example = status === 'needsReview' ? format.example : undefined
  const parts = example ? [{ text: example }] : templateParts(format.template)
  const count = countLabel(format.messages, 'message')
  const summary = format.from && format.to ? `${count} · ${formatMessageDates(format.from, format.to, now)}` : count

  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={[name, STATUS_LABELS[status], summary, parts.map(({ text }) => text).join('')].join(', ')}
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
                  icon={KIND_ICONS[formatKind(format.template)]}
                  size={FORMAT_ICON_SIZE}
                  color='brandLink'
                />
              </View>
              <Text
                weight='medium'
                numberOfLines={1}
                style={styles.title}
              >
                {name}
              </Text>
              <StatusPill status={status} />
            </View>
            <MessageToken
              testID={testID ? `${testID}-message` : undefined}
              parts={parts}
              template={!example}
              style={styles.message}
            />
            <View style={styles.foot}>
              <Icon
                icon={MessageSquareText}
                size={COUNT_ICON_SIZE}
                color='iconSubtle'
              />
              <Text
                variant='meta'
                tone='subtle'
                style={styles.count}
              >
                {summary}
              </Text>
            </View>
          </Surface>
        </View>
      )}
    </Pressable>
  )
}
