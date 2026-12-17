import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { StyleSheet } from 'react-native-unistyles'

/** add shows on a card swiped right, skip on a card swiped left. */
export type SwipeStampKind = 'add' | 'skip'

interface StampColors {
  text: ColorToken
  border: ColorToken
  fill: ColorToken
}

// From design-handoff/html/screens/13-SMS-review.html. The Atoms board fills SKIP with surface1; the
// screen fills it with surface2, the colour of the swipe card it sits on.
export const STAMP_COLORS: Record<SwipeStampKind, StampColors> = {
  add: { text: 'brandOnSelected', border: 'brand', fill: 'surfaceSelected' },
  skip: { text: 'textMuted', border: 'lineStrong', fill: 'surface2' },
}

export const styles = StyleSheet.create((theme) => ({
  stamp: (kind: SwipeStampKind) => {
    const { border, fill } = STAMP_COLORS[kind]

    return {
      alignSelf: 'flex-start',
      paddingVertical: 5,
      paddingHorizontal: 11,
      borderRadius: theme.radius.chip,
      borderWidth: 1,
      borderColor: theme.colors[border],
      backgroundColor: theme.colors[fill],
    }
  },
  label: (kind: SwipeStampKind) => ({
    color: theme.colors[STAMP_COLORS[kind].text],
  }),
}))
