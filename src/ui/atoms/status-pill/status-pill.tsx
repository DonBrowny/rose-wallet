import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { BadgeQuestionMark, CircleCheck, EyeOff, type LucideIcon } from 'lucide-react-native'
import { View } from 'react-native'
import { STATUS_COLORS, STATUS_ICON_SIZE, styles, type PillStatus } from './status-pill.styles'

export const STATUS_LABELS: Record<PillStatus, string> = {
  needsReview: 'Needs review',
  inUse: 'In use',
  ignored: 'Ignored',
}

// The handoff draws Phosphor icons: a seal with a question mark, a filled check circle, and a third the
// handoff does not name. These are the closest Lucide icons.
export const STATUS_ICONS: Record<PillStatus, LucideIcon> = {
  needsReview: BadgeQuestionMark,
  inUse: CircleCheck,
  ignored: EyeOff,
}

export interface StatusPillProps {
  status: PillStatus
  /** Defaults to the status's own wording: Needs review, In use, Ignored. */
  label?: string
  testID?: string
}

/** The state of a message format: Needs review, In use or Ignored. */
export function StatusPill({ status, label, testID }: StatusPillProps) {
  return (
    <View
      testID={testID}
      style={styles.pill(status)}
    >
      <Icon
        icon={STATUS_ICONS[status]}
        testID={testID ? `${testID}-icon` : undefined}
        size={STATUS_ICON_SIZE}
        color={STATUS_COLORS[status].content}
      />
      <Text
        variant='meta'
        numberOfLines={1}
        style={styles.label(status)}
      >
        {label ?? STATUS_LABELS[status]}
      </Text>
    </View>
  )
}
