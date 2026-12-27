import { SwipeStamp } from '@/ui/atoms/swipe-stamp/swipe-stamp'
import type { SwipeStampKind } from '@/ui/atoms/swipe-stamp/swipe-stamp.styles'
import { useImperativeHandle, type ReactNode, type Ref } from 'react'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { styles } from './swipe-card.styles'

/** How far a card has to be dragged, as a part of its width, or how fast it has to be thrown (dp per second). */
const SWIPE_DISTANCE = 0.3
const SWIPE_VELOCITY = 800
const LEAVE_MS = 200
// A drag starts after this much, so that the page still scrolls and the buttons still take taps.
const DRAG_START = 12

/** How much a stamp shows when the card is dragged x of its width: fully once a swipe would count. */
export function stampOpacity(x: number, width: number, kind: SwipeStampKind): number {
  'worklet'
  const distance = SWIPE_DISTANCE * width
  const towards = kind === 'add' ? x : -x
  return distance > 0 ? Math.min(1, Math.max(0, towards / distance)) : 0
}

export interface SwipeCardHandle {
  /** Sends the card off, as a swipe does: right to add, left to skip. */
  leave: (kind: SwipeStampKind) => void
}

export interface SwipeCardProps {
  ref?: Ref<SwipeCardHandle>
  /**
   * Asked before the card leaves, by a swipe or by its buttons. When it resolves to false, the card goes back to its
   * place and onLeave is not called.
   */
  canLeave?: (kind: SwipeStampKind) => Promise<boolean>
  /** Called once the card is off the screen. The caller takes it away, or resolves to false to bring it back. */
  onLeave: (kind: SwipeStampKind) => Promise<boolean>
  children: ReactNode
  /** The gesture gets `${testID}-pan`, the stamps `${testID}-add` and `${testID}-skip`. */
  testID?: string
}

/** A card to swipe right to add or left to skip (13). While it is dragged, a stamp says which of the two it will be. */
export function SwipeCard({ ref, canLeave, onLeave, children, testID = 'swipe-card' }: SwipeCardProps) {
  const x = useSharedValue(0)
  const width = useSharedValue(0)
  const isLeaving = useSharedValue(false)

  function comeBack() {
    isLeaving.set(false)
    x.set(withTiming(0))
  }

  async function finish(kind: SwipeStampKind) {
    if (!(await onLeave(kind))) comeBack()
  }

  async function ask(kind: SwipeStampKind) {
    if (!canLeave || (await canLeave(kind))) flyOff(kind)
    else comeBack()
  }

  function leave(kind: SwipeStampKind) {
    'worklet'
    if (isLeaving.get()) return
    isLeaving.set(true)
    scheduleOnRN(ask, kind)
  }

  function flyOff(kind: SwipeStampKind) {
    // Its width and a half: past the edge of the screen, whatever the margin around the card.
    const end = (kind === 'add' ? 1.5 : -1.5) * width.get()
    x.set(
      withTiming(end, { duration: LEAVE_MS }, (finished) => {
        if (finished) scheduleOnRN(finish, kind)
      })
    )
  }

  useImperativeHandle(ref, () => ({ leave }))

  const pan = Gesture.Pan()
    .activeOffsetX([-DRAG_START, DRAG_START])
    .failOffsetY([-DRAG_START, DRAG_START])
    .onUpdate(({ translationX }) => {
      if (!isLeaving.get()) x.set(translationX)
    })
    .onEnd(({ translationX, velocityX }) => {
      const isFar = Math.abs(translationX) > SWIPE_DISTANCE * width.get()
      // A throw back towards the middle is not a swipe.
      const isThrown = Math.abs(velocityX) > SWIPE_VELOCITY && velocityX * translationX > 0
      if (isFar || isThrown) leave(translationX > 0 ? 'add' : 'skip')
      else if (!isLeaving.get()) x.set(withTiming(0))
    })
    .withTestId(`${testID}-pan`)

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }))
  const addStyle = useAnimatedStyle(() => ({ opacity: stampOpacity(x.get(), width.get(), 'add') }))
  const skipStyle = useAnimatedStyle(() => ({ opacity: stampOpacity(x.get(), width.get(), 'skip') }))

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        testID={testID}
        onLayout={({ nativeEvent }) => width.set(nativeEvent.layout.width)}
        style={cardStyle}
      >
        {children}
        {/* For the eyes only: TalkBack users add and skip with the buttons. */}
        <Animated.View
          testID={`${testID}-add`}
          pointerEvents='none'
          importantForAccessibility='no-hide-descendants'
          style={[styles.stamp('right'), addStyle]}
        >
          <SwipeStamp kind='add' />
        </Animated.View>
        <Animated.View
          testID={`${testID}-skip`}
          pointerEvents='none'
          importantForAccessibility='no-hide-descendants'
          style={[styles.stamp('left'), skipStyle]}
        >
          <SwipeStamp kind='skip' />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  )
}
