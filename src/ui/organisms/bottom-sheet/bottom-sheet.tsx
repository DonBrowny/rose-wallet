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
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, BackHandler, View, type Text as RNText } from 'react-native'
import { KeyboardController, KeyboardEvents } from 'react-native-keyboard-controller'
import Animated, { Extrapolation, interpolate, useAnimatedStyle } from 'react-native-reanimated'
import { UnistylesRuntime } from 'react-native-unistyles'
import { styles } from './bottom-sheet.styles'
import { useHideBehindSheet } from './sheet-host'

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
  /**
   * The sheet's content. The grabber gets `${testID}-handle`, the panel behind it `${testID}-background`,
   * the Scrim `${testID}-scrim`.
   */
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
  testID,
}: BottomSheetProps) {
  const sheetRef = useRef<BottomSheetModal>(null)
  // Whether the caller wants the sheet shown. A dismiss it did not ask for (a swipe down) calls onClose.
  const isWanted = useRef(visible)
  // Whether the sheet was presented and has not been dismissed yet.
  const isPresented = useRef(false)
  // The sheet's first heading, and whether TalkBack's focus still has to move to it.
  const headingRef = useRef<RNText>(null)
  const isFocusPending = useRef(false)

  useEffect(() => {
    isWanted.current = visible
    if (visible) {
      isPresented.current = true
      isFocusPending.current = true
      sheetRef.current?.present()
    } else if (isPresented.current) {
      // Only a presented sheet is dismissed: the library marks a sheet dismissed before it was ever
      // presented as dismissing, and then never shows it.
      sheetRef.current?.dismiss()
    }
  }, [visible])

  // TalkBack cannot reach the screen behind an open sheet.
  useHideBehindSheet(visible)
  const isKeyboardShown = useIsKeyboardShown()

  // The library does not listen for the Android back button: close the sheet on it while it is open.
  useEffect(() => {
    if (!visible) return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose()
      return true
    })
    return () => subscription.remove()
  }, [visible, onClose])

  // A gorhom sheet is not a window of its own, so TalkBack's focus stays where it was (on the button
  // that opened it, now hidden). Once the sheet has slid up, move it to the sheet's first heading.
  const handleChange = useCallback((index: number) => {
    if (index < 0 || !isFocusPending.current) return
    isFocusPending.current = false
    if (headingRef.current) AccessibilityInfo.sendAccessibilityEvent(headingRef.current, 'focus')
  }, [])

  const handleDismiss = useCallback(() => {
    isPresented.current = false
    if (isWanted.current) onClose()
  }, [onClose])

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <SheetBackdrop
        {...props}
        onPress={onClose}
        testID={testID ? `${testID}-scrim` : undefined}
      />
    ),
    [onClose, testID]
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

  const content = (
    <View
      testID={testID}
      accessibilityViewIsModal
      style={styles.sheet(isKeyboardShown)}
    >
      {label ? (
        <Text
          ref={headingRef}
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
            ref={label ? undefined : headingRef}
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
  )

  return (
    <BottomSheetModal
      ref={sheetRef}
      onChange={handleChange}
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
      // TalkBack reads the sheet's own elements, not one "Bottom Sheet" element, and the panel
      // around them is not an "adjustable" stop of its own.
      accessible={false}
      accessibilityLabel={null}
      accessibilityRole={null}
    >
      {scrollable ? (
        <BottomSheetScrollView keyboardShouldPersistTaps='handled'>{content}</BottomSheetScrollView>
      ) : (
        <BottomSheetView>{content}</BottomSheetView>
      )}
    </BottomSheetModal>
  )
}

// Whether the keyboard is up or on its way up. Read at the start of its animation, so the sheet's
// foot loses the bottom inset as it rises: the keyboard covers the navigation bar.
function useIsKeyboardShown(): boolean {
  const [isShown, setIsShown] = useState(() => KeyboardController.isVisible())

  useEffect(() => {
    const show = KeyboardEvents.addListener('keyboardWillShow', () => setIsShown(true))
    const hide = KeyboardEvents.addListener('keyboardWillHide', () => setIsShown(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])

  return isShown
}

interface SheetBackdropProps extends BottomSheetBackdropProps {
  onPress: () => void
  testID?: string
}

// The Scrim, faded in and out with the sheet. A tap on it closes the sheet. It is hidden from
// TalkBack, as under a dialog: the full-screen scrim comes before the sheet, so TalkBack sometimes
// put its focus there when the sheet opened, and back there after a dialog over the sheet closed.
// A TalkBack user closes the sheet with Back or Cancel.
function SheetBackdrop({ animatedIndex, style, onPress, testID }: SheetBackdropProps) {
  const fade = useAnimatedStyle(() => ({
    opacity: interpolate(animatedIndex.value, [-1, 0], [0, 1], Extrapolation.CLAMP),
  }))

  return (
    <Animated.View style={[style, fade]}>
      <Scrim
        testID={testID}
        onPress={onPress}
        hiddenFromTalkBack
      />
    </Animated.View>
  )
}

// The grabber, with room above and below it: the sheet's drag handle. Hidden from TalkBack, which
// closes the sheet with Back or Cancel.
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
