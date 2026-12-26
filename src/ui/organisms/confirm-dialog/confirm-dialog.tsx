import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { ActionPair } from '@/ui/molecules/action-pair/action-pair'
import { ModalLayer } from '@/ui/organisms/modal-layer/modal-layer'
import { Info, Trash2, type LucideIcon } from 'lucide-react-native'
import { useRef, type ComponentRef, type Ref } from 'react'
import { AccessibilityInfo, ScrollView, View } from 'react-native'
import { DIALOG_ICON_SIZE, dialogIconColor, styles } from './confirm-dialog.styles'

export interface ConfirmDialogProps {
  /** Shows the dialog. The caller owns this state and sets it to false in onClose. */
  visible: boolean
  /** Called by Cancel, a scrim tap and the Android back button. None of these confirms. */
  onClose: () => void
  /** Called by the confirm button. The caller closes the dialog when the action is done. */
  onConfirm: () => void
  /** A short question: "Delete expense?" */
  title: string
  /** What happens if the user confirms: "It comes off your totals straight away." */
  message: string
  /** The confirm button's label: a verb ("Delete", "Undo import", "Skip tour"), never "OK". */
  confirmLabel: string
  /** Defaults to "Cancel". */
  cancelLabel?: string
  /**
   * The action destroys something: the confirm button is the solid destructive kind and the icon
   * tile is danger. Otherwise the confirm button is primary and the tile is brand.
   */
  destructive?: boolean
  /**
   * The tile's icon. Defaults to a bin for a destructive dialog, an info mark otherwise. null leaves
   * the tile out.
   */
  icon?: LucideIcon | null
  /**
   * The card. The part that scrolls gets `${testID}-text`, the icon tile `${testID}-tile`, the layer's Modal `${testID}-layer`, the buttons
   * `${testID}-cancel` and `${testID}-confirm`.
   */
  testID?: string
}

/**
 * A question on the Scrim before an action that cannot be taken back: a centred card with an
 * optional icon tile, a title, a short text, Cancel and one confirm button labelled with a verb.
 * Cancel, the Android back button and a scrim tap all close it without confirming. When it opens, TalkBack moves to the title and reads it
 * with the text.
 */
export function ConfirmDialog({ visible, ...card }: ConfirmDialogProps) {
  const heading = useRef<ComponentRef<typeof View>>(null)

  function focusHeading() {
    if (heading.current) AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus')
  }

  return (
    <ModalLayer
      testID={card.testID ? `${card.testID}-layer` : undefined}
      visible={visible}
      onClose={card.onClose}
      onShow={focusHeading}
    >
      <ConfirmCard
        {...card}
        headingRef={heading}
      />
    </ModalLayer>
  )
}

type ConfirmCardProps = Omit<ConfirmDialogProps, 'visible'> & { headingRef?: Ref<ComponentRef<typeof View>> }

/** The dialog's card. On its own only in stories, which can then draw it at any size. */
export function ConfirmCard({
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  icon,
  testID,
  headingRef,
}: ConfirmCardProps) {
  return (
    <View
      testID={testID}
      accessibilityViewIsModal
      style={styles.card}
    >
      {/* More text than there is room for, at the largest text sizes, scrolls: the buttons stay on the screen. */}
      <ScrollView
        testID={testID ? `${testID}-text` : undefined}
        persistentScrollbar
        style={styles.text}
        contentContainerStyle={styles.textContent}
      >
        {icon === null ? null : (
          <View
            testID={testID ? `${testID}-tile` : undefined}
            style={styles.tile(destructive)}
          >
            <Icon
              icon={icon ?? (destructive ? Trash2 : Info)}
              color={dialogIconColor(destructive)}
              size={DIALOG_ICON_SIZE}
            />
          </View>
        )}
        {/* Title and text are read as one, so TalkBack says both when the dialog opens. */}
        <View
          ref={headingRef}
          accessible
          accessibilityRole='header'
          accessibilityLabel={`${title}${/[.?!]$/.test(title) ? '' : '.'} ${message}`}
        >
          <Text variant='headingSm'>{title}</Text>
          <Text
            variant='body'
            tone='muted'
            paragraph
            style={styles.message}
          >
            {message}
          </Text>
        </View>
      </ScrollView>
      <ActionPair
        secondary={{ label: cancelLabel, onPress: onClose, testID: testID && `${testID}-cancel` }}
        primary={{
          label: confirmLabel,
          onPress: onConfirm,
          kind: destructive ? 'destructive' : 'primary',
          testID: testID && `${testID}-confirm`,
        }}
        style={styles.actions}
      />
    </View>
  )
}
