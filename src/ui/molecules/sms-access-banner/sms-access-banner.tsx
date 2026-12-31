import { SOURCES } from '@/theme/expense-tokens'
import { Notice } from '@/ui/molecules/notice/notice'
import type { StyleProp, ViewStyle } from 'react-native'

export interface SmsAccessBannerProps {
  onAllow: () => void
  onDismiss: () => void
  /** How many banners a BannerStack has behind this one. TalkBack reads it after the text: "2 more notices". */
  moreNotices?: number
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

const TITLE = 'Rose isn’t reading your bank SMS'
const TEXT =
  'Expenses you type and statements you import still count. Allow SMS access to add bank spends from your messages.'

/** Says that Rose has no SMS access (27-Home-sms-off), with a way to allow it and a way to put it off. */
export function SmsAccessBanner({ onAllow, onDismiss, moreNotices, testID, style }: SmsAccessBannerProps) {
  return (
    <Notice
      testID={testID}
      icon={SOURCES.sms.icon}
      title={TITLE}
      text={TEXT}
      actions={[
        { label: 'Allow SMS access', onPress: onAllow },
        { label: 'Not now', onPress: onDismiss },
      ]}
      moreNotices={moreNotices}
      style={style}
    />
  )
}
