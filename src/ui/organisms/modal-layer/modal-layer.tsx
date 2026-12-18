import { Scrim } from '@/ui/atoms/scrim/scrim'
import type { ReactNode } from 'react'
import { Modal, View } from 'react-native'
import { styles } from './modal-layer.styles'

export interface ModalLayerProps {
  /** Shows the layer. The caller owns this state and sets it to false in onClose. */
  visible: boolean
  /** Called on a scrim tap and on the Android back button. Neither confirms anything. */
  onClose: () => void
  /** Called once the layer is on screen: the place to move TalkBack's focus. */
  onShow?: () => void
  children: ReactNode
  /** The Modal. The view that lays out the content gets `${testID}-content`, the Scrim `${testID}-scrim`. */
  testID?: string
}

/**
 * The layer under every dialog: a Modal over the whole screen, the Scrim, and the content centred
 * above it, 24 from the sides. A scrim tap and the Android back button call onClose.
 *
 * The scrim is hidden from TalkBack: the dialog on it has its own way out (Cancel, and Back), and
 * as the first element of the Modal's window it would take TalkBack's focus when the layer opens.
 *
 * The Modal draws under the status and navigation bars (edge to edge), so the content is kept clear
 * of both. BottomSheet does not use this layer: it is built on @gorhom/bottom-sheet.
 */
export function ModalLayer({ visible, onClose, onShow, children, testID }: ModalLayerProps) {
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
          testID={testID ? `${testID}-scrim` : undefined}
          onPress={onClose}
          hiddenFromTalkBack
        />
        <View
          testID={testID ? `${testID}-content` : undefined}
          pointerEvents='box-none'
          style={styles.content}
        >
          {children}
        </View>
      </View>
    </Modal>
  )
}
