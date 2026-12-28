import type { ReadScreenshot } from '@/types/screenshot'
import { Icon } from '@/ui/atoms/icon/icon'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { cropInImage, markInCrop, placeInCrop } from '@/utils/screenshot/place-in-crop'
import { readingLine } from '@/utils/screenshot/reading-line'
import { ChevronRight, Image as ImageIcon } from 'lucide-react-native'
import { Image, Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { SCREENSHOT_ICON_SIZE, styles } from './screenshot-card.styles'

export interface ScreenshotCardProps extends ReadScreenshot {
  /** Drawn in capitals. Defaults to "Read from this screenshot". */
  heading?: string
  /** The line under the image: "Kept encrypted on this phone". Only where the image is kept. */
  footnote?: string
  /** Opens the whole screenshot. The card is then a button, with "Open" beside its heading. */
  onPress?: () => void
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** The image gets `${testID}-image`, a mark `${testID}-mark-merchant`, `-mark-amount` or `-mark-status`, the line around a mark `-edge-…`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

const MARKS = ['merchant', 'amount', 'status'] as const

/**
 * The part of a payment screenshot that Rose read (76 to 82), as SourceMessageCard shows a message: what was read is
 * outlined in two lines, one of them clear on any receipt, and the image keeps its own colours in every theme. TalkBack reads the card as one item that says what was
 * read.
 */
export function ScreenshotCard({
  image,
  crop,
  marks,
  reading,
  heading = 'Read from this screenshot',
  footnote,
  onPress,
  showPressed = false,
  testID,
  style,
}: ScreenshotCardProps) {
  const shown = cropInImage(image, crop)
  const line = readingLine(reading)
  const label = [line ? `${heading}: ${line}` : heading, footnote].filter(Boolean).join('. ')

  function card(pressed: boolean) {
    return (
      <Surface
        tone='inset'
        dashed
        style={styles.card(pressed)}
      >
        <View style={styles.head}>
          <Icon
            icon={ImageIcon}
            color='brandLink'
            size={SCREENSHOT_ICON_SIZE}
          />
          <Text
            variant='label'
            tone='subtle'
            style={styles.heading}
          >
            {heading}
          </Text>
          {onPress ? (
            <View style={styles.open}>
              <Text
                variant='caption'
                weight='medium'
                tone='brand'
              >
                Open
              </Text>
              <Icon
                icon={ChevronRight}
                color='brandLink'
                size={SCREENSHOT_ICON_SIZE}
              />
            </View>
          ) : null}
        </View>
        <View style={styles.frame(shown)}>
          <View style={styles.window}>
            <Image
              testID={testID ? `${testID}-image` : undefined}
              source={{ uri: image.uri }}
              resizeMode='stretch'
              fadeDuration={0}
              style={[styles.placed, placeInCrop({ x: 0, y: 0, width: image.width, height: image.height }, shown)]}
            />
          </View>
          {MARKS.map((value) => {
            const place = markInCrop(marks[value], shown)
            return place ? (
              <View
                key={value}
                style={[styles.placed, place]}
              >
                <View
                  testID={testID ? `${testID}-edge-${value}` : undefined}
                  style={styles.edge}
                >
                  <View
                    testID={testID ? `${testID}-mark-${value}` : undefined}
                    style={styles.mark}
                  />
                </View>
              </View>
            ) : null
          })}
        </View>
        {footnote ? (
          <Text
            variant='meta'
            tone='subtle'
            style={styles.footnote}
          >
            {footnote}
          </Text>
        ) : null}
      </Surface>
    )
  }

  if (!onPress) {
    return (
      <View
        testID={testID}
        accessible
        accessibilityLabel={label}
        style={style}
      >
        {card(false)}
      </View>
    )
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={label}
      accessibilityHint='Opens the whole screenshot'
      onPress={onPress}
      style={style}
    >
      {({ pressed }) => card(pressed || showPressed)}
    </Pressable>
  )
}
