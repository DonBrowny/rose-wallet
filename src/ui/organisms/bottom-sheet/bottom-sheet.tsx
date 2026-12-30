import { useIsKeyboardShown } from '@/hooks/use-is-keyboard-shown'
import { Icon } from '@/ui/atoms/icon/icon'
import { Scrim } from '@/ui/atoms/scrim/scrim'
import { Text, type TextRef } from '@/ui/atoms/text/text'
import { ActionPair, type ActionPairProps } from '@/ui/molecules/action-pair/action-pair'
import { useToastFooter } from '@/ui/molecules/toast/toast-footer'
import {
  BottomSheetFooter,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetView,
  type BottomSheetBackdropProps,
  type BottomSheetBackgroundProps,
  type BottomSheetFooterProps,
} from '@gorhom/bottom-sheet'
import type { LucideIcon } from 'lucide-react-native'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { AccessibilityInfo, BackHandler, View, type StyleProp, type TextStyle } from 'react-native'
import Animated, { Extrapolation, interpolate, useAnimatedStyle } from 'react-native-reanimated'
import { UnistylesRuntime } from 'react-native-unistyles'
import { createStore, useStore, type StoreApi } from 'zustand'
import { HANDLE_HEIGHT, styles, TITLE_ICON_SIZE } from './bottom-sheet.styles'
import { useDrawsScrim, useHideBehindSheet } from './sheet-host'

export interface BottomSheetProps {
  /** Shows the sheet. The caller owns this state and sets it to false in onClose. */
  visible: boolean
  /** Called on a swipe down, a scrim tap and the Android back button. */
  onClose: () => void
  /** The small capitals label at the top: "Add an expense", "August budget". */
  label?: string
  /** A few words at the end of the label's line: "Up to 50 MB each" (87). Only with a label. */
  labelEnd?: string
  /** A display heading under the label: "Move to a category". */
  title?: string
  /** An icon before the title, which is then a line of text (75 to 81), not a display heading. */
  titleIcon?: LucideIcon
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
   * Keeps the actions at the foot of the sheet, above the keyboard too, while the rest scrolls. Two labels too wide for
   * one row then take two. Only with `scrollable`, and the same for as long as the sheet is open.
   */
  pinActions?: boolean
  /**
   * The sheet's content. The grabber gets `${testID}-handle`, the panel behind it `${testID}-background`,
   * the Scrim `${testID}-scrim`, the action pair with the room around it `${testID}-actions`.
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
  labelEnd,
  title,
  titleIcon,
  children,
  actions,
  scrollable = false,
  pinActions = false,
  testID,
}: BottomSheetProps) {
  const sheetRef = useRef<BottomSheetModal>(null)
  // Whether the caller wants the sheet shown. A dismiss it did not ask for (a swipe down) calls onClose.
  const isWanted = useRef(visible)
  // Whether the sheet was presented and has not been dismissed yet.
  const isPresented = useRef(false)
  // Whether the caller closed the sheet and it is still sliding away.
  const isLeaving = useRef(false)
  // Whether it was wanted again meanwhile, and has to be presented once it is gone.
  const isReturning = useRef(false)
  // A new modal after each dismissal, and the one in use. The library (5.2.14) says of a sheet that was wanted again
  // twice that it is gone, and takes the second time for the new one.
  const [modal, setModal] = useState(0)
  const currentModal = useRef(0)
  // The sheet's first heading, and whether TalkBack's focus still has to move to it.
  const headingRef = useRef<TextRef>(null)
  const isFocusPending = useRef(false)

  const present = useCallback(() => {
    isPresented.current = true
    isFocusPending.current = true
    sheetRef.current?.present()
  }, [])

  useEffect(() => {
    isWanted.current = visible
    if (visible) {
      present()
    } else if (isPresented.current) {
      // Only a presented sheet is dismissed: the library marks a sheet dismissed before it was ever
      // presented as dismissing, and then never shows it.
      isLeaving.current = true
      sheetRef.current?.dismiss()
    }
  }, [visible, present])

  useEffect(() => {
    if (isReturning.current && isWanted.current) present()
    isReturning.current = false
  }, [modal, present])

  // TalkBack cannot reach the screen behind an open sheet.
  useHideBehindSheet(visible)
  // The sheet's foot loses the bottom inset as the keyboard rises: the keyboard covers the navigation bar.
  const isKeyboardShown = useIsKeyboardShown()
  // Toasts show over sheets. They sit above the sheet's buttons, or above a whole sheet of options, which has no buttons
  // and does not scroll. What scrolls can be moved clear of a toast.
  const isAllFoot = !actions && !scrollable
  const keepToastsAbove = useToastFooter({ isShown: visible, above: isAllFoot ? HANDLE_HEIGHT : 0 })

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
    if (currentModal.current !== modal) return
    currentModal.current = modal + 1
    setModal(modal + 1)
    const wasLeaving = isLeaving.current
    isPresented.current = false
    isLeaving.current = false
    if (!isWanted.current) return
    // Wanted again while it slid away: the library goes on to the end, and that is no close of the user's.
    if (wasLeaving) isReturning.current = true
    else onClose()
  }, [modal, onClose])

  // Not while the sheet slides away: its scrim is there to the end, and the tap was meant for what comes after it.
  const handleScrimPress = useCallback(() => {
    if (isWanted.current) onClose()
  }, [onClose])

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <SheetBackdrop
        {...props}
        onPress={handleScrimPress}
        testID={testID ? `${testID}-scrim` : undefined}
      />
    ),
    [handleScrimPress, testID]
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

  const isPinned = pinActions && scrollable
  const actionPair = actions ? (
    <View
      testID={testID ? `${testID}-actions` : undefined}
      onLayout={keepToastsAbove}
      style={[styles.actions, styles.foot(isKeyboardShown), isPinned && styles.pinnedActions]}
    >
      <ActionPair
        {...actions}
        wraps={isPinned}
      />
    </View>
  ) : null

  // The library takes a component for its footer, and mounts the buttons again when it gets another one: under a finger,
  // the tap would be lost. So it gets the same one each time, which reads the buttons from a store. A context does not
  // reach it: a sheet is drawn at the app root.
  const [footer] = useState(() => createStore<PinnedFooter>(() => ({ actions: null })))
  useLayoutEffect(() => {
    if (isPinned) footer.setState({ actions: actionPair })
  })
  const renderFooter = useCallback(
    (props: BottomSheetFooterProps) => (
      <BottomSheetFooter {...props}>
        <PinnedActions footer={footer} />
      </BottomSheetFooter>
    ),
    [footer]
  )

  const content = (
    <View
      testID={testID}
      accessibilityViewIsModal
      onLayout={isAllFoot ? keepToastsAbove : undefined}
      style={[styles.sheet, actions ? undefined : styles.foot(isKeyboardShown)]}
    >
      {label && labelEnd ? (
        <View style={[styles.label, styles.labelRow]}>
          <SheetLabel
            label={label}
            headingRef={headingRef}
            style={styles.labelText}
          />
          <Text
            variant='meta'
            tone='subtle'
          >
            {labelEnd}
          </Text>
        </View>
      ) : label ? (
        <SheetLabel
          label={label}
          headingRef={headingRef}
          style={styles.label}
        />
      ) : null}
      {title ? (
        <SheetTitle
          title={title}
          icon={titleIcon}
          headingRef={label ? undefined : headingRef}
        />
      ) : null}
      {children}
      {isPinned ? null : actionPair}
    </View>
  )

  return (
    <BottomSheetModal
      key={modal}
      ref={sheetRef}
      onChange={handleChange}
      onDismiss={handleDismiss}
      backdropComponent={renderBackdrop}
      handleComponent={renderHandle}
      backgroundComponent={renderBackground}
      footerComponent={isPinned ? renderFooter : undefined}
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
        <BottomSheetScrollView
          keyboardShouldPersistTaps='handled'
          // The content ends above the pinned actions.
          enableFooterMarginAdjustment={isPinned}
        >
          {content}
        </BottomSheetScrollView>
      ) : (
        <BottomSheetView>{content}</BottomSheetView>
      )}
    </BottomSheetModal>
  )
}

interface PinnedFooter {
  actions: ReactNode
}

function PinnedActions({ footer }: { footer: StoreApi<PinnedFooter> }) {
  return useStore(footer, ({ actions }) => actions)
}

interface SheetLabelProps {
  label: string
  headingRef: RefObject<TextRef | null>
  style: StyleProp<TextStyle>
}

function SheetLabel({ label, headingRef, style }: SheetLabelProps) {
  return (
    <Text
      ref={headingRef}
      variant='label'
      tone='subtle'
      accessibilityRole='header'
      style={style}
    >
      {label}
    </Text>
  )
}

interface SheetTitleProps {
  title: string
  icon?: LucideIcon
  headingRef?: RefObject<TextRef | null>
}

// A sheet that goes on to another title while it is open says something new: TalkBack's focus goes back to its start.
function SheetTitle({ title, icon, headingRef }: SheetTitleProps) {
  const saidTitle = useRef(title)

  useEffect(() => {
    if (saidTitle.current === title) return
    saidTitle.current = title
    if (headingRef?.current) AccessibilityInfo.sendAccessibilityEvent(headingRef.current, 'focus')
  }, [title, headingRef])

  if (!icon) {
    return (
      <View style={styles.title}>
        <Text
          ref={headingRef}
          variant='headingSm'
          accessibilityRole='header'
        >
          {title}
        </Text>
      </View>
    )
  }
  return (
    <View style={styles.titleWithIcon}>
      <Icon
        icon={icon}
        color='brandLink'
        size={TITLE_ICON_SIZE}
      />
      <Text
        ref={headingRef}
        variant='title'
        accessibilityRole='header'
        style={styles.titleText}
      >
        {title}
      </Text>
    </View>
  )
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
  const drawsScrim = useDrawsScrim()
  const fade = useAnimatedStyle(() => ({
    opacity: interpolate(animatedIndex.value, [-1, 0], [0, 1], Extrapolation.CLAMP),
  }))

  return (
    <Animated.View style={[style, fade]}>
      <Scrim
        testID={testID}
        onPress={onPress}
        hiddenFromTalkBack
        isClear={!drawsScrim}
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
