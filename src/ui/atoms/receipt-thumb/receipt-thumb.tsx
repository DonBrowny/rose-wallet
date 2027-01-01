import type { ReceiptPreview } from '@/types/receipt'
import { Text } from '@/ui/atoms/text/text'
import { Image, View } from 'react-native'
import { styles, TAG_MAX_TEXT_SCALE, type ReceiptThumbSize } from './receipt-thumb.styles'

export interface ReceiptThumbProps extends Pick<ReceiptPreview, 'kind' | 'image'> {
  /** card (3 wide by 4 high, as wide as its place), square (56) or strip (44 by 58). */
  size: ReceiptThumbSize
  /** The picture gets `${testID}-image`. */
  testID?: string
}

/**
 * A receipt as a small picture, in the paper's own colours in every theme. It shows the top of the paper; a PDF has a tag
 * that says so. Hidden from TalkBack: what it lies in says which receipt it is.
 */
export function ReceiptThumb({ kind, image, size, testID }: ReceiptThumbProps) {
  return (
    <View
      testID={testID}
      importantForAccessibility='no-hide-descendants'
      style={styles.frame(size)}
    >
      {image ? (
        <Image
          testID={testID ? `${testID}-image` : undefined}
          source={{ uri: image.uri }}
          resizeMode='stretch'
          fadeDuration={0}
          style={styles.image(size, image.width / image.height)}
        />
      ) : null}
      {/* Over the picture, so that its edge is seen on a paper of any colour. */}
      <View style={styles.edge} />
      {kind === 'pdf' && image ? (
        <View style={styles.tag}>
          <Text
            variant='label'
            weight='medium'
            maxFontSizeMultiplier={TAG_MAX_TEXT_SCALE}
            style={styles.tagText}
          >
            PDF
          </Text>
        </View>
      ) : null}
    </View>
  )
}
