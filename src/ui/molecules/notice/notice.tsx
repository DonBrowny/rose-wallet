import { Button } from '@/ui/atoms/button/button'
import { Icon } from '@/ui/atoms/icon/icon'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { moreNoticesLabel } from '@/ui/molecules/banner/more-notices'
import type { LucideIcon } from 'lucide-react-native'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { NOTICE_ICON_SIZE, styles } from './notice.styles'

export interface NoticeAction {
  label: string
  onPress: () => void
  testID?: string
}

export interface NoticeProps {
  /** In brandLink, beside the title. */
  icon: LucideIcon
  /** One line or two: "Last scan was 5 days ago". */
  title: string
  /** A sentence under it. */
  text: string
  /** The first is a secondary button, the second a ghost one. */
  actions: [NoticeAction] | [NoticeAction, NoticeAction]
  /** How many banners a BannerStack has behind this one. TalkBack reads it after the text: "2 more notices". */
  moreNotices?: number
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * A notice with its actions under the text, on a selected ground: the shape of the SMS access banner (27-Home-sms-off),
 * which is drawn with it. TalkBack reads the title and the text as one, then the actions.
 */
export function Notice({ icon, title, text, actions, moreNotices, testID, style }: NoticeProps) {
  const more = moreNoticesLabel(moreNotices)
  const [first, second] = actions

  return (
    <Surface
      testID={testID}
      tone='selected'
      style={[styles.notice, style]}
    >
      <Icon
        icon={icon}
        size={NOTICE_ICON_SIZE}
        color='brandLink'
      />
      <View style={styles.content}>
        <View
          accessible
          // Alone it is read as the two texts inside.
          accessibilityLabel={more && `${title}, ${text} ${more}`}
        >
          <Text weight='medium'>{title}</Text>
          <Text
            variant='meta'
            tone='muted'
            paragraph
            style={styles.text}
          >
            {text}
          </Text>
        </View>
        <View style={styles.actions}>
          <Button
            testID={first.testID}
            kind='secondary'
            label={first.label}
            onPress={first.onPress}
          />
          {second ? (
            <Button
              testID={second.testID}
              kind='ghost'
              label={second.label}
              onPress={second.onPress}
            />
          ) : null}
        </View>
      </View>
    </Surface>
  )
}
