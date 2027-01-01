import { SOURCES } from '@/theme/expense-tokens'
import { Notice } from '@/ui/molecules/notice/notice'
import type { StyleProp, ViewStyle } from 'react-native'

export interface ScanDueBannerProps {
  /** The words of the count, from scanAgo(): "5 days ago". */
  ago: string
  /** Scan SMS. */
  onScan: () => void
  /** Not now. */
  onLater: () => void
  /** How many banners a BannerStack has behind this one. TalkBack reads it after the text: "2 more notices". */
  moreNotices?: number
  /** The buttons get `${testID}-scan` and `${testID}-later`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

export const SCAN_DUE_TEXT = 'Spends in your bank messages since then aren’t counted yet.'

/**
 * Says on Home that the last scan was a while ago (102), with the scan itself and a way to put it off. It never shows an
 * amount, a shop or a count of spends: Rose has read nothing yet.
 */
export function ScanDueBanner({ ago, onScan, onLater, moreNotices, testID, style }: ScanDueBannerProps) {
  return (
    <Notice
      testID={testID}
      icon={SOURCES.sms.icon}
      title={`Last scan was ${ago}`}
      text={SCAN_DUE_TEXT}
      actions={[
        { label: 'Scan SMS', onPress: onScan, testID: testID && `${testID}-scan` },
        { label: 'Not now', onPress: onLater, testID: testID && `${testID}-later` },
      ]}
      moreNotices={moreNotices}
      style={style}
    />
  )
}
