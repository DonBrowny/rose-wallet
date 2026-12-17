import { paceColors } from '@/theme/expense-tokens'
import type { PaceState } from '@/theme/pace'
import type { TextWeight } from '@/ui/atoms/text/text.styles'
import { StyleSheet } from 'react-native-unistyles'

// The weight of the pill's text, as PaceColors.weight gives it: 500 for the filled pills (under,
// ahead, over), the body weight for the others. It does not depend on the theme, so the component
// reads it here instead of reading the theme in render. The spec keeps the two in step.
export const PACE_WEIGHT: Record<PaceState, TextWeight> = {
  fresh: 'regular',
  under: 'medium',
  on: 'regular',
  ahead: 'medium',
  over: 'medium',
}

export const PACE_ICON_SIZE = 13

// From the Atoms board and design-handoff/html/screens/04-Home.html: 5 px above and below, 8 before
// the icon, 11 after the text. 11.5 px text, drawn in the meta token.
export const styles = StyleSheet.create((theme) => ({
  pill: (state: PaceState) => {
    const pace = paceColors(theme, state)

    return {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      paddingVertical: 5,
      paddingStart: theme.spacing.xs,
      paddingEnd: 11,
      borderRadius: theme.radius.chip,
      borderWidth: 1,
      borderColor: pace.border,
      backgroundColor: pace.fill,
    }
  },
  label: (state: PaceState) => ({
    color: paceColors(theme, state).text,
  }),
}))
