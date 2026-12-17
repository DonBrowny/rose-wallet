import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { StyleSheet } from 'react-native-unistyles'

/** A past month under its budget, a past month over it, or the month in progress. */
export type ChartBarState = 'under' | 'over' | 'current'

// From design-handoff/html/screens/09-History.html. The Atoms board draws an under-budget month in
// surfaceSelected with a brandEdge border; the History screen draws it in surface2 with a lineStrong
// border, and the screens win.
const STATES: Record<ChartBarState, { fill: ColorToken; border: ColorToken }> = {
  under: { fill: 'surface2', border: 'lineStrong' },
  over: { fill: 'dangerFill', border: 'dangerEdge' },
  current: { fill: 'brand', border: 'brand' },
}

// The screens round the top corners 5 and the bottom ones 3. The nearest theme radius is sm (6); the
// bottom is half of it.
export const styles = StyleSheet.create((theme) => ({
  bar: (state: ChartBarState, height: number) => {
    const { fill, border } = STATES[state]

    return {
      height: Math.max(0, height),
      borderWidth: 1,
      borderColor: theme.colors[border],
      backgroundColor: theme.colors[fill],
      borderTopLeftRadius: theme.radius.sm,
      borderTopRightRadius: theme.radius.sm,
      borderBottomLeftRadius: theme.radius.sm / 2,
      borderBottomRightRadius: theme.radius.sm / 2,
    }
  },
}))
