import { Icon } from '@/ui/atoms/icon/icon'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { countLabel } from '@/utils/message-format/count-label'
import { History } from 'lucide-react-native'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { SCAN_ICON_SIZE, styles } from './scan-summary-card.styles'

export interface ScanSummaryCardProps {
  messages: number
  formats: number
  /** When messages were last scanned: "18 Aug, 6:02 AM". Left out before the first scan. */
  lastScanned?: string
  /** A scan runs now. */
  scanning?: boolean
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** What Rose made of the user's messages (16): how many, in how many formats, and when it last looked. */
export function ScanSummaryCard({
  messages,
  formats,
  lastScanned,
  scanning = false,
  testID,
  style,
}: ScanSummaryCardProps) {
  const scanText = scanning ? 'Scanning your messages…' : lastScanned ? `Last scanned ${lastScanned}` : null

  return (
    <Surface
      testID={testID}
      tone='inset'
      style={[styles.card, style]}
    >
      <Text
        variant='meta'
        tone='muted'
        paragraph
      >
        <Text
          variant='meta'
          tone='secondary'
          paragraph
        >
          {countLabel(messages, 'message')}
        </Text>
        {' grouped into '}
        <Text
          variant='meta'
          tone='secondary'
          paragraph
        >
          {countLabel(formats, 'format')}
        </Text>
        . Confirm a format once and every future message in it is read the same way.
      </Text>
      {scanText ? (
        <View
          accessibilityLiveRegion='polite'
          style={styles.scan}
        >
          <Icon
            icon={History}
            size={SCAN_ICON_SIZE}
            color='brandLink'
          />
          <Text
            variant='meta'
            tone='brand'
            style={styles.scanText}
          >
            {scanText}
          </Text>
        </View>
      ) : null}
    </Surface>
  )
}
