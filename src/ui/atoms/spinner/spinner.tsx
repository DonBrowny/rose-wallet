import { useEffect } from 'react'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { styles, type SpinnerSize } from './spinner.styles'

export interface SpinnerProps {
  /** `m` beside a line of text (20 dp, the default), `l` on its own (32 dp). */
  size?: SpinnerSize
  /** It turns, unless Reduce Motion is on. False holds it still, for screenshots. */
  animate?: boolean
  testID?: string
}

/** A ring that turns while something runs. TalkBack skips it: the words beside it say what runs. */
export function Spinner({ size = 'm', animate = true, testID }: SpinnerProps) {
  const reduceMotion = useReducedMotion()
  const turn = useSharedValue(0)
  const spinning = animate && !reduceMotion

  useEffect(() => {
    if (!spinning) return
    turn.value = withRepeat(withTiming(360, { duration: 900, easing: Easing.linear }), -1)
    return () => cancelAnimation(turn)
  }, [spinning, turn])

  const turning = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }))
  return (
    <Animated.View
      testID={testID}
      style={[styles.ring(size), turning]}
    />
  )
}
