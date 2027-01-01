import { Banner } from '@/ui/molecules/banner/banner'
import { formatsBannerWords } from '@/utils/message-format/formats-banner-words'
import { Braces } from 'lucide-react-native'
import type { StyleProp, ViewStyle } from 'react-native'

export interface FormatsBannerProps {
  /** How many formats need review. */
  toReview?: number
  /** How many formats in use no longer read their newest messages (#283). */
  toTeach?: number
  onPress: () => void
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * The banner that leads to Message formats, at the end of the review and on the result of a scan: formats to review,
 * and those to teach again (formatsBannerWords). Nothing when there are neither.
 */
export function FormatsBanner({ toReview, toTeach, onPress, testID, style }: FormatsBannerProps) {
  const words = formatsBannerWords(toReview, toTeach)
  if (!words) return null

  return (
    <Banner
      testID={testID}
      icon={Braces}
      title={words.title}
      text={words.text}
      onPress={onPress}
      style={style}
    />
  )
}
