import { Scrim } from '@/ui/atoms/scrim/scrim'
import type { ReactNode } from 'react'
import { Modal, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { styles, type ModalPlacement } from './modal-layer.styles'

export interface ModalLayerProps {
  /** Shows the layer. The caller owns this state and sets it to false in onClose. */
  visible: boolean
  /** Called on a scrim tap and on the Android back button. Neither confirms anything. */
  onClose: () => void
  /** bottom for a sheet, center for a dialog. */
  placement: ModalPlacement
  /** What a scrim tap does, read by TalkBack. Defaults to "Close". */
  closeLabel?: string
  /** Called once the layer is on screen: the place to move TalkBack's focus. */
  onShow?: () => void
  children: ReactNode
  /** The Modal. The view that lays out the content gets `${testID}-content`. */
  testID?: string
}

/**
 * The layer under every bottom sheet and dialog: a Modal over the whole screen, the Scrim, and the
 * content above it. A scrim tap and the Android back button call onClose. The content moves up
 * with the keyboard.
 *
 * The Modal draws under the status and navigation bars (edge to edge), so the content keeps clear of
 * them itself: BottomSheet pads its foot by the bottom inset, a centred dialog is kept inside both.
 */
export function ModalLayer({ visible, onClose, placement, closeLabel, onShow, children, testID }: ModalLayerProps) {
  return (
    <Modal
      testID={testID}
      visible={visible}
      transparent
      animationType='fade'
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onShow={onShow}
    >
      <View style={styles.root}>
        <Scrim
          onPress={onClose}
          accessibilityLabel={closeLabel}
        />
        {/* The keyboard view sets its own bottom padding, so the layout padding sits on a view inside it. */}
        <KeyboardAvoidingView
          behavior='padding'
          pointerEvents='box-none'
          style={styles.root}
        >
          <View
            testID={testID ? `${testID}-content` : undefined}
            pointerEvents='box-none'
            style={styles.content(placement)}
          >
            {children}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  )
}
