import { Coachmark } from '@/ui/molecules/coachmark/coachmark'
import { measureNow } from '@/utils/layout/measure-now'
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type Ref,
  type RefObject,
} from 'react'
import { AccessibilityInfo, BackHandler, PixelRatio, Pressable, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { UnistylesRuntime, useUnistyles, withUnistyles } from 'react-native-unistyles'
import { scrimProps, styles, type AnchorRadius } from './coachmark-layer.styles'
import { placeCoachmark, scrimPath, type Box, type Size } from './place-coachmark'

export type ViewRef = ComponentRef<typeof View>

export interface CoachmarkLayerHandle {
  /** Measures the element again. The layer does it on every render of its own and when its size changes. */
  measure: () => void
}

export interface CoachmarkLayerProps {
  ref?: Ref<CoachmarkLayerHandle>
  /** The element the tip points at. Nothing shows, and nothing is blocked, until it can be measured. */
  anchor: RefObject<ViewRef | null>
  anchorRadius: AnchorRadius
  /** What a tap on the element does, for TalkBack: the element itself is behind the layer. */
  anchorLabel: string
  onAnchorPress: () => void
  title: string
  text: string
  step: number
  steps: number
  nextLabel: string
  onNext: () => void
  /** Skip, and Android's Back. */
  onSkip: () => void
  /** The tip gets `${testID}-tip`, the ringed element `${testID}-anchor`. */
  testID?: string
}

interface ScrimDrawingProps {
  anchor: Box
  layer: Size
  /** From the theme. */
  fill?: string
  radius?: number
}

function ScrimDrawing({ anchor, layer, fill, radius = 0 }: ScrimDrawingProps) {
  return (
    <Svg
      width={layer.width}
      height={layer.height}
      pointerEvents='none'
      style={styles.scrim}
    >
      <Path
        d={scrimPath(anchor, radius, layer)}
        fill={fill}
        fillRule='evenodd'
      />
    </Svg>
  )
}

const SCRIMS = {
  md: withUnistyles(ScrimDrawing, scrimProps('md')),
  fab: withUnistyles(ScrimDrawing, scrimProps('fab')),
}

interface Measured {
  anchor: Box
  layer: Size
}

function isSame(a: Measured | undefined, b: Measured): boolean {
  return (
    a !== undefined &&
    a.anchor.x === b.anchor.x &&
    a.anchor.y === b.anchor.y &&
    a.anchor.width === b.anchor.width &&
    a.anchor.height === b.anchor.height &&
    a.layer.width === b.layer.width &&
    a.layer.height === b.layer.height
  )
}

interface TipHeight {
  content: string
  height: number
}

/**
 * The tallest a tip with this content has measured. Android rounds a height to whole pixels by where the view is, so
 * the same tip can be a pixel taller on one side of its element than on the other. The height picks the side: with the
 * last one measured, the tip could go back and forth for ever. The tallest only grows, so the side settles, whatever
 * the size of a pixel.
 */
function tallestTip(current: TipHeight | undefined, next: TipHeight): TipHeight {
  return current?.content === next.content && current.height >= next.height ? current : next
}

/**
 * A step of the tour over a screen (63, 64): the screen dimmed, one element left clear with a ring round it, and a tip
 * that points at it. Render it last in a view that fills the screen, and hide what is before it from TalkBack. A tap on
 * the element calls onAnchorPress; a tap anywhere else does nothing.
 *
 * It lies in the screen, not in a Modal, so the element and the layer are measured in the same window: there is no
 * status bar height to correct for.
 */
export function CoachmarkLayer({
  ref,
  anchor,
  anchorRadius,
  anchorLabel,
  onAnchorPress,
  onSkip,
  testID,
  ...tip
}: CoachmarkLayerProps) {
  const { rt } = useUnistyles()
  const layerRef = useRef<ViewRef>(null)
  const tipRef = useRef<ViewRef>(null)
  const contentRef = useRef<ViewRef>(null)
  const [measured, setMeasured] = useState<Measured>()
  const [tallest, setTallest] = useState<TipHeight>()
  // What the tip's height depends on, besides the side it is on. The theme sets the weight of its text.
  const content = [
    tip.title,
    tip.text,
    tip.nextLabel,
    measured?.layer.width,
    PixelRatio.getFontScale(),
    rt.themeName,
  ].join('|')

  const measure = useCallback(() => {
    measureNow(layerRef.current, (layer) =>
      measureNow(anchor.current, ({ pageX, pageY, width, height }) => {
        const next = {
          anchor: { x: pageX - layer.pageX, y: pageY - layer.pageY, width, height },
          layer: { width: layer.width, height: layer.height },
        }
        setMeasured((current) => (isSame(current, next) ? current : next))
      })
    )
    measureNow(tipRef.current, ({ height }) => setTallest((current) => tallestTip(current, { content, height })))
  }, [anchor, content])

  // On every render: whatever moved the element rendered the screen, and this with it. The tip's own height is known a
  // render after the element, all before the first frame is drawn.
  useLayoutEffect(measure)
  useImperativeHandle(ref, () => ({ measure }), [measure])

  const isShown = measured !== undefined

  // Back closes the tip first, as it closes a dialog.
  useEffect(() => {
    if (!isShown) return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onSkip()
      return true
    })
    return () => subscription.remove()
  }, [isShown, onSkip])

  // Nothing else moves TalkBack's focus off the button that started the tour, which is now hidden.
  useEffect(() => {
    if (isShown && contentRef.current) AccessibilityInfo.sendAccessibilityEvent(contentRef.current, 'focus')
  }, [isShown])

  const place = measured && placeCoachmark(measured.anchor, measured.layer, UnistylesRuntime.insets, tallest?.height)
  const Scrim = SCRIMS[anchorRadius]
  const child = (name: string) => (testID ? `${testID}-${name}` : undefined)

  return (
    <View
      ref={layerRef}
      testID={testID}
      accessibilityViewIsModal
      pointerEvents={isShown ? 'auto' : 'none'}
      onLayout={measure}
      // Takes the touch, so it does not reach the screen behind.
      onStartShouldSetResponder={() => true}
      style={styles.layer}
    >
      {measured && place ? (
        <>
          <Scrim {...measured} />
          <Coachmark
            ref={tipRef}
            {...tip}
            testID={child('tip')}
            onSkip={onSkip}
            side={place.side}
            arrowLeft={place.arrowLeft}
            contentRef={contentRef}
            style={styles.tip(place)}
          />
          {/* Over the tip's shadow, as 64 draws it. */}
          <View
            testID={child('ring')}
            pointerEvents='none'
            style={styles.ring(measured.anchor, anchorRadius)}
          >
            <View style={styles.ringGap(anchorRadius)} />
          </View>
          <Pressable
            testID={child('anchor')}
            accessibilityRole='button'
            accessibilityLabel={anchorLabel}
            onPress={onAnchorPress}
            style={styles.anchor(measured.anchor)}
          />
        </>
      ) : null}
    </View>
  )
}
