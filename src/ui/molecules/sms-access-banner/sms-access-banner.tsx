import { SOURCES } from '@/theme/expense-tokens'
import { Button } from '@/ui/atoms/button/button'
import { Icon } from '@/ui/atoms/icon/icon'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { moreNoticesLabel } from '@/ui/molecules/banner/more-notices'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { SMS_BANNER_ICON_SIZE, styles } from './sms-access-banner.styles'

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
  const more = moreNoticesLabel(moreNotices)

  return (
    <Surface
      testID={testID}
      tone='selected'
      style={[styles.banner, style]}
    >
      <Icon
        icon={SOURCES.sms.icon}
        size={SMS_BANNER_ICON_SIZE}
        color='brandLink'
      />
      <View style={styles.content}>
        <View
          accessible
          // Alone it is read as the two texts inside.
          accessibilityLabel={more && `${TITLE}, ${TEXT} ${more}`}
        >
          <Text weight='medium'>{TITLE}</Text>
          <Text
            variant='meta'
            tone='muted'
            paragraph
            style={styles.text}
          >
            {TEXT}
          </Text>
        </View>
        <View style={styles.actions}>
          <Button
            kind='secondary'
            label='Allow SMS access'
            onPress={onAllow}
          />
          <Button
            kind='ghost'
            label='Not now'
            onPress={onDismiss}
          />
        </View>
      </View>
    </Surface>
  )
}
