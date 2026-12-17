import { Text } from '@/ui/atoms/text/text'
import { ActionPair, type ActionPairProps } from '@/ui/molecules/action-pair/action-pair'
import { ModalLayer } from '@/ui/organisms/modal-layer/modal-layer'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { styles } from './bottom-sheet.styles'

export interface BottomSheetProps {
  /** Shows the sheet. The caller owns this state and sets it to false in onClose. */
  visible: boolean
  /** Called on a scrim tap and on the Android back button. */
  onClose: () => void
  /** The small capitals label at the top: "Add an expense", "August budget". */
  label?: string
  /** A display heading under the label: "Move to a category". */
  title?: string
  /** The body: SheetOptions in a column 8 apart, or any content. */
  children?: ReactNode
  /** The action pair at the foot, usually Cancel and one primary action. */
  actions?: Pick<ActionPairProps, 'primary' | 'secondary'>
  /** What a scrim tap does, read by TalkBack. Defaults to "Close". */
  closeLabel?: string
  /** The sheet panel. The layer's Modal gets `${testID}-layer`. */
  testID?: string
}

/**
 * A sheet that rises from the foot of the screen, on the Scrim: a grabber, an optional label and
 * title, the body and an optional action pair. It closes on a scrim tap and on the Android back
 * button, moves up with the keyboard, and keeps its foot clear of the navigation bar.
 *
 * The grabber only shows that this is a sheet: it does not drag. Close with the scrim, Back or Cancel.
 */
export function BottomSheet({
  visible,
  onClose,
  label,
  title,
  children,
  actions,
  closeLabel,
  testID,
}: BottomSheetProps) {
  return (
    <ModalLayer
      testID={testID ? `${testID}-layer` : undefined}
      visible={visible}
      onClose={onClose}
      placement='bottom'
      closeLabel={closeLabel}
    >
      <View
        testID={testID}
        accessibilityViewIsModal
        style={styles.sheet}
      >
        <View style={styles.grabber} />
        {label ? (
          <Text
            variant='label'
            tone='subtle'
            accessibilityRole='header'
            style={styles.label}
          >
            {label}
          </Text>
        ) : null}
        {title ? (
          <View style={styles.title}>
            <Text
              variant='headingSm'
              accessibilityRole='header'
            >
              {title}
            </Text>
          </View>
        ) : null}
        {children}
        {actions ? (
          <ActionPair
            {...actions}
            style={styles.actions}
          />
        ) : null}
      </View>
    </ModalLayer>
  )
}
