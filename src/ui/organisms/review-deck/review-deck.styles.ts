import { StyleSheet } from 'react-native-unistyles'

/** How many cards of the queue are drawn: the top one and two behind it. */
export const DECK_SIZE = 3

// The cards behind the top one, from design-handoff/html/screens/13-SMS-review.html.
const BEHIND = [
  { opacity: 1, translateY: 0, scale: 1 },
  { opacity: 0.55, translateY: 9, scale: 0.965 },
  { opacity: 0.3, translateY: 18, scale: 0.93 },
]

export const styles = StyleSheet.create(() => ({
  deck: {
    gap: 14,
  },
  behind: (depth: number) => {
    const { opacity, translateY, scale } = BEHIND[depth]
    return {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      // As high as the top card, even when its own message is longer.
      overflow: 'hidden',
      opacity,
      transform: [{ translateY }, { scale }],
    }
  },
}))
