import { Scrim } from '@/ui/atoms/scrim/scrim'
import { Text } from '@/ui/atoms/text/text'
import { ActionPair, type ActionPairProps } from '@/ui/molecules/action-pair/action-pair'
import {
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetView,
  type BottomSheetBackdropProps,
  type BottomSheetBackgroundProps,
} from '@gorhom/bottom-sheet'
import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import { BackHandler, View } from 'react-native'
import Animated, { Extrapolation, interpolate, useAnimatedStyle } from 'react-native-reanimated'
import { UnistylesRuntime } from 'react-native-unistyles'
import { styles } from './bottom-sheet.styles'

export interface BottomSheetProps {
  /** Shows the sheet. The caller owns this state and sets it to false in onClose. */
  visible: boolean
  /** Called on a swipe down, a scrim tap and the Android back button. */
  onClose: () => void
  /** The small capitals label at the top: "Add an expense", "August budget". */
  label?: string
  /** A display heading under the label: "Move to a category". */
  title?: string
  /** The body: SheetOptions in a column 8 apart, or any content. */
  children?: ReactNode
  /** The action pair at the foot, usually Cancel and one primary action. */
  actions?: Pick<ActionPairProps, 'primary' | 'secondary'>
  /**
   * For a body that can be taller than the screen: the sheet stops below the status bar and its
   * content (label, title, body and actions) scrolls.
   */
  scrollable?: boolean
  /** What a scrim tap does, read by TalkBack. Defaults to "Close". */
  closeLabel?: string
  /** The sheet's content. The grabber gets `${testID}-handle`, the panel behind it `${testID}-background`. */
  testID?: string
}

/**
 * A sheet that slides up from the foot of the screen, on the Scrim, built on @gorhom/bottom-sheet's
 * BottomSheetModal: a grabber, an optional label and title, the body and an optional action pair.
 * It closes on a swipe down, a scrim tap and the Android back button, stays above the keyboard
 * (put a TextField in it: TextField types into the sheet's own input there), and keeps its foot
 * clear of the navigation bar. Needs a BottomSheetModalProvider above it (the app root has one).
 */
export function BottomSheet({
  visible,
  onClose,
  label,
  title,
  children,
  actions,
  scrollable = false,
  closeLabel,
  testID,
}: BottomSheetProps) {
  const sheetRef = useRef<BottomSheetModal>(null)
  // Whether the caller wants the sheet shown. A dismiss it did not ask for (a swipe down) calls onClose.
  const isWanted = useRef(visible)

  useEffect(() => {
    isWanted.current = visible
    if (visible) {
      sheetRef.current?.present()
    } else {
      sheetRef.current?.dismiss()
    }
  }, [visible])

  // The library does not listen for the Android back button: close the sheet on it while it is open.
  useEffect(() => {
    if (!visible) return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose()
      return true
    })
    return () => subscription.remove()
  }, [visible, onClose])

  const handleDismiss = useCallback(() => {
    if (isWanted.current) onClose()
  }, [onClose])

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <SheetBackdrop
        {...props}
        onPress={onClose}
        closeLabel={closeLabel}
      />
    ),
    [onClose, closeLabel]
  )
  const renderHandle = useCallback(() => <SheetHandle testID={testID ? `${testID}-handle` : undefined} />, [testID])
  const renderBackground = useCallback(
    ({ style }: BottomSheetBackgroundProps) => (
      <View
        testID={testID ? `${testID}-background` : undefined}
        pointerEvents='none'
        style={[style, styles.background]}
      />
    ),
    [testID]
  )

  const Body = scrollable ? BottomSheetScrollView : BottomSheetView

  return (
    <BottomSheetModal
      ref={sheetRef}
      onDismiss={handleDismiss}
      backdropComponent={renderBackdrop}
      handleComponent={renderHandle}
      backgroundComponent={renderBackground}
      // Sizes itself to its content, and stops below the status bar.
      enableDynamicSizing
      topInset={UnistylesRuntime.insets.top}
      enablePanDownToClose
      // With a focused BottomSheetTextInput, the sheet moves up by the keyboard's height.
      keyboardBehavior='interactive'
      keyboardBlurBehavior='restore'
      // TalkBack reads the sheet's own elements, not one "Bottom Sheet" element.
      accessible={false}
    >
      <Body keyboardShouldPersistTaps='handled'>
        <View
          testID={testID}
          accessibilityViewIsModal
          style={styles.sheet}
        >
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
      </Body>
    </BottomSheetModal>
  )
}

interface SheetBackdropProps extends BottomSheetBackdropProps {
  onPress: () => void
  closeLabel?: string
}

// The Scrim, faded in and out with the sheet. A tap on it closes the sheet.
function SheetBackdrop({ animatedIndex, style, onPress, closeLabel }: SheetBackdropProps) {
  const fade = useAnimatedStyle(() => ({
    opacity: interpolate(animatedIndex.value, [-1, 0], [0, 1], Extrapolation.CLAMP),
  }))

  return (
    <Animated.View style={[style, fade]}>
      <Scrim
        onPress={onPress}
        accessibilityLabel={closeLabel}
      />
    </Animated.View>
  )
}

// The grabber, with room above and below it: the sheet's drag handle. Hidden from TalkBack, which
// closes the sheet with the scrim, Back or Cancel.
function SheetHandle({ testID }: { testID?: string }) {
  return (
    <View
      testID={testID}
      importantForAccessibility='no-hide-descendants'
      style={styles.handle}
    >
      <View style={styles.grabber} />
    </View>
  )
}
