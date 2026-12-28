import type { ReadScreenshot } from '@/types/screenshot'
import { IconButton } from '@/ui/atoms/icon-button/icon-button'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { ToastRoom } from '@/ui/molecules/toast/toast-room'
import { ConfirmDialog, type ConfirmDialogProps } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import { formatAmount } from '@/utils/formatter/format-amount'
import { readingLine } from '@/utils/screenshot/reading-line'
import { Trash2 } from 'lucide-react-native'
import { Image, ScrollView, View } from 'react-native'
import { BIN_ICON_SIZE, styles } from './expense-screenshot-view.styles'

export interface ExpenseScreenshotViewProps extends Pick<ReadScreenshot, 'image' | 'reading'> {
  /** The expense's amount: the question names it. */
  amount: number
  /** The question is open. */
  confirmingRemove?: boolean
  onBack: () => void
  /** The bin: asks before removing. */
  onRemove: () => void
  onCancelRemove: () => void
  onConfirmRemove: () => void
}

/** What the bin asks (84). */
export function removeScreenshotQuestion(
  amount: number
): Pick<ConfirmDialogProps, 'title' | 'message' | 'confirmLabel' | 'destructive' | 'icon'> {
  return {
    title: 'Remove the screenshot?',
    message: `The ₹${formatAmount(amount)} expense stays. The image is deleted from Rose and can’t be brought back.`,
    confirmLabel: 'Remove',
    destructive: true,
    icon: null,
  }
}

/** The whole screenshot of an expense (83): the image, where it is kept and when it goes, and a bin that asks first. */
export function ExpenseScreenshotView({
  image,
  reading,
  amount,
  confirmingRemove = false,
  onBack,
  onRemove,
  onCancelRemove,
  onConfirmRemove,
}: ExpenseScreenshotViewProps) {
  const line = readingLine(reading)

  return (
    <View style={styles.container}>
      <AppBar
        title='Screenshot'
        onBack={onBack}
        right={
          <IconButton
            testID='expense-screenshot-remove'
            icon={Trash2}
            iconSize={BIN_ICON_SIZE}
            color='iconSubtle'
            accessibilityLabel='Remove screenshot'
            onPress={onRemove}
            style={styles.bin}
          />
        }
      />
      <ScrollView
        testID='expense-screenshot-scroll'
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View
          testID='expense-screenshot-image'
          accessible
          accessibilityRole='image'
          accessibilityLabel={line ? `The whole screenshot: ${line}` : 'The whole screenshot'}
          style={styles.frame(image)}
        >
          <Image
            source={{ uri: image.uri }}
            resizeMode='stretch'
            fadeDuration={0}
            style={styles.image}
          />
        </View>
        <Text
          testID='expense-screenshot-kept'
          variant='caption'
          tone='muted'
          paragraph
        >
          Kept encrypted on this phone. It goes when you delete the expense, and a CSV export leaves it out.
        </Text>
        <ToastRoom />
      </ScrollView>
      <ConfirmDialog
        {...removeScreenshotQuestion(amount)}
        testID='expense-screenshot-dialog'
        visible={confirmingRemove}
        onClose={onCancelRemove}
        onConfirm={onConfirmRemove}
      />
    </View>
  )
}
