import type { ReceiptPage } from '@/types/receipt'
import { measureNow } from '@/utils/layout/measure-now'
import {
  keptOnTable,
  layOutPaper,
  pagesInView,
  placeLimits,
  TAP_ZOOM,
  zoomedAt,
  type PagesInView,
  type PaperLayout,
  type PaperPlace,
} from '@/utils/receipt/paper-place'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { Image, View, type LayoutChangeEvent } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  cancelAnimation,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { styles } from './receipt-table.styles'

const ZOOM_MS = 200

export interface ReceiptTableProps {
  /** One below the other. A photo is one page. */
  pages: ReceiptPage[]
  /** What TalkBack says of the paper, which is one image to it. */
  accessibilityLabel: string
  /** Called when other pages come into view, and once at the start. */
  onPagesInView?: (pages: PagesInView) => void
  /** Opens with the paper zoomed in at this place: for the gallery. */
  startPlace?: PaperPlace
  /** The paper gets `${testID}-paper`, a page `${testID}-page-1`, the gestures `-pan`, `-pinch` and `-double-tap`. */
  testID?: string
}

interface Size {
  width: number
  height: number
}

/**
 * The table an opened receipt lies on (92 to 94), as wide as the screen. A drag moves the paper, with a fling at the end;
 * a pinch makes it up to 4 times as large, and so does a double tap, which also puts it back.
 */
export function ReceiptTable({ testID = 'receipt-table', accessibilityLabel, ...paper }: ReceiptTableProps) {
  const table = useRef<ComponentRef<typeof View>>(null)
  const [size, setSize] = useState<Size | null>(null)

  function keepSize({ width, height }: Size) {
    if (width > 0 && height > 0 && (size?.width !== width || size.height !== height)) setSize({ width, height })
  }

  // Before the first frame, so that the paper is never seen anywhere else than in its place.
  useLayoutEffect(() => measureNow(table.current, ({ width, height }) => setSize({ width, height })), [])

  return (
    <View
      ref={table}
      testID={testID}
      accessible
      accessibilityRole='image'
      accessibilityLabel={accessibilityLabel}
      onLayout={({ nativeEvent }: LayoutChangeEvent) => keepSize(nativeEvent.layout)}
      style={styles.table}
    >
      {size ? (
        <Paper
          {...paper}
          size={size}
          testID={testID}
        />
      ) : null}
    </View>
  )
}

interface PaperProps extends Omit<ReceiptTableProps, 'accessibilityLabel'> {
  size: Size
}

function Paper({ pages, size, onPagesInView, startPlace, testID }: PaperProps) {
  const { width, height } = size
  const layout = useMemo(() => layOutPaper(pages, width, height), [pages, width, height])
  const [start] = useState(() => keptOnTable(startPlace ?? { scale: 1, x: 0, y: 0 }, layout))
  const [inView, setInView] = useState(() => pagesInView(start, layout))
  const scale = useSharedValue(start.scale)
  const x = useSharedValue(start.x)
  const y = useSharedValue(start.y)
  /** The place when the fingers came down, and for a pinch the point between them. */
  const held = useSharedValue({ scale: 1, x: 0, y: 0, focalX: 0, focalY: 0 })

  function put(place: PaperPlace) {
    'worklet'
    scale.set(place.scale)
    x.set(place.x)
    y.set(place.y)
  }

  function hold(focalX = 0, focalY = 0) {
    'worklet'
    held.set({ scale: scale.get(), x: x.get(), y: y.get(), focalX, focalY })
  }

  function stop() {
    'worklet'
    cancelAnimation(scale)
    cancelAnimation(x)
    cancelAnimation(y)
  }

  // The table can change its height while it is open, when the words under it take another line. A page that was drawn
  // changes nothing here, and must not stop a fling.
  const laidOut = useRef<PaperLayout>(layout)
  useEffect(() => {
    const before = laidOut.current
    laidOut.current = layout
    const isSame =
      before.width === layout.width && before.height === layout.height && before.paperHeight === layout.paperHeight
    if (isSame) return
    const place = keptOnTable({ scale: scale.get(), x: x.get(), y: y.get() }, layout)
    scale.set(place.scale)
    x.set(place.x)
    y.set(place.y)
  }, [layout, scale, x, y])

  function report(pagesNow: PagesInView) {
    setInView(pagesNow)
    onPagesInView?.(pagesNow)
  }

  useEffect(() => {
    onPagesInView?.(inView)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, at the start: what changes later is reported below
  }, [])

  // Compared with what was reported, not with the hook's own last value, which it does not have at its first change.
  const reported = useSharedValue(inView)
  useAnimatedReaction(
    () => pagesInView({ scale: scale.get(), x: x.get(), y: y.get() }, layout),
    (now) => {
      const last = reported.get()
      if (now.first === last.first && now.last === last.last && now.current === last.current) return
      reported.set(now)
      scheduleOnRN(report, now)
    }
  )

  // One finger: with a second one it becomes a pinch.
  const pan = Gesture.Pan()
    .maxPointers(1)
    .onBegin(stop)
    .onStart(() => hold())
    .onUpdate(({ translationX, translationY }) => {
      const from = held.get()
      put(keptOnTable({ scale: from.scale, x: from.x + translationX, y: from.y + translationY }, layout))
    })
    .onEnd(({ velocityX, velocityY }, isDone) => {
      if (!isDone) return
      const limits = placeLimits(scale.get(), layout)
      x.set(withDecay({ velocity: velocityX, clamp: limits.x }))
      y.set(withDecay({ velocity: velocityY, clamp: limits.y }))
    })
    .withTestId(`${testID}-pan`)

  const pinch = Gesture.Pinch()
    .onStart(({ focalX, focalY }) => {
      stop()
      hold(focalX, focalY)
    })
    .onUpdate(({ scale: factor, focalX, focalY }) => {
      const from = held.get()
      const between = { x: from.focalX, y: from.focalY }
      put(zoomedAt(from, from.scale * factor, between, layout, { x: focalX, y: focalY }))
    })
    .withTestId(`${testID}-pinch`)

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((at, isDone) => {
      if (!isDone) return
      const place = { scale: scale.get(), x: x.get(), y: y.get() }
      const next = zoomedAt(place, place.scale > 1 ? 1 : TAP_ZOOM, at, layout)
      // The three move together, so the point under the finger stays there on the way.
      scale.set(withTiming(next.scale, { duration: ZOOM_MS }))
      x.set(withTiming(next.x, { duration: ZOOM_MS }))
      y.set(withTiming(next.y, { duration: ZOOM_MS }))
    })
    .withTestId(`${testID}-double-tap`)

  // A drag or a pinch that starts ends a double tap: else two quick flicks are one, because the library sets a tap no limit
  // on how far the finger goes. A finger that only shifts a little starts no drag (Android's touch slop).
  const gestures = Gesture.Race(Gesture.Simultaneous(pinch, pan), doubleTap)

  const placeStyle = useAnimatedStyle(() => ({
    // From the top left corner, as paper-place.ts counts. Here and not in the stylesheet: Unistyles does not hand it on to
    // Android, which then zooms from the middle, and the left side of the paper can't be reached.
    transformOrigin: [0, 0, 0],
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }))

  return (
    <GestureDetector gesture={gestures}>
      <View style={styles.touch}>
        <Animated.View
          testID={`${testID}-paper`}
          style={[styles.paper(width), placeStyle]}
        >
          {pages.map(({ uri }, index) => (
            <View
              key={index}
              testID={`${testID}-page-${index + 1}`}
              style={styles.page(layout.pages[index].top, layout.pages[index].height)}
            >
              {/* Only what is seen, and the next one: 40 pages would fill the phone's memory. */}
              {uri && index >= inView.first - 1 && index <= inView.last + 1 ? (
                <Image
                  testID={`${testID}-page-${index + 1}-image`}
                  source={{ uri }}
                  resizeMode='stretch'
                  // As sharp as it is, because it can be zoomed: with any other value React Native has Fresco halve a JPEG
                  // until its longer side is at most 2,048 pixels, and a long receipt can't be read then.
                  resizeMethod='none'
                  fadeDuration={0}
                  style={styles.image}
                />
              ) : null}
            </View>
          ))}
        </Animated.View>
      </View>
    </GestureDetector>
  )
}
