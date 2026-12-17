import { paragraphLineHeight, typography, type TypeStyle, type TypeToken } from '@/theme/scales'
import { StyleSheet } from 'react-native-unistyles'

/** regular is the theme's body weight (300 in Dark, 400 in the others). */
export type TextWeight = 'regular' | 'medium' | 'semibold'

export type TextTone = 'primary' | 'secondary' | 'muted' | 'subtle' | 'brand' | 'positive' | 'warning' | 'danger'

export type TextAlign = 'left' | 'center' | 'right'

// React Native on Android cuts text at the edge of its line box. The display tokens draw the tail of
// a comma, descenders and the ring of Å outside it (#88). Display text gets this much room above and
// below, and gives the same amount back with a negative margin, so the layout does not move.
export const DISPLAY_BLEED = 8

/** The weight a token is drawn in when no weight is given. */
export function defaultWeight(variant: TypeToken): TextWeight {
  return typography[variant].weight === 'body' ? 'regular' : 'medium'
}

/** Display text is padded against clipping (see DISPLAY_BLEED). */
export function isDisplay(variant: TypeToken): boolean {
  return typography[variant].font === 'display'
}

export const styles = StyleSheet.create((theme) => ({
  text: (variant: TypeToken, weight: TextWeight, tone: TextTone, paragraph: boolean, tabular: boolean) => {
    const token: TypeStyle = theme.typography[variant]

    // The display fonts are embedded at 500 and 600 only, so regular display text is drawn at 500.
    // The mono font has one weight.
    let fontFamily: string = theme.fonts.mono
    if (token.font === 'display') {
      fontFamily = theme.fonts.display[weight === 'semibold' ? 600 : 500]
    } else if (token.font === 'body') {
      fontFamily = theme.fonts.body[weight === 'semibold' ? 600 : weight === 'medium' ? 500 : theme.fonts.bodyWeight]
    }

    const color = {
      primary: theme.colors.textPrimary,
      secondary: theme.colors.textSecondary,
      muted: theme.colors.textMuted,
      subtle: theme.colors.textSubtle,
      brand: theme.colors.brandLink,
      positive: theme.colors.positiveText,
      warning: theme.colors.warningText,
      danger: theme.colors.dangerText,
    }[tone]

    return {
      fontFamily,
      fontSize: token.fontSize,
      lineHeight: paragraph ? Math.round(token.fontSize * paragraphLineHeight) : token.lineHeight,
      letterSpacing: token.letterSpacing,
      textTransform: token.textTransform ?? 'none',
      fontVariant: tabular ? ['tabular-nums'] : [],
      color,
    }
  },
  align: (align: TextAlign) => ({
    textAlign: align,
  }),
  // On the text itself: room for the glyphs that reach outside the line box.
  bleed: {
    paddingVertical: DISPLAY_BLEED,
  },
  // On the text, or on the frame around it: gives the room back, so the layout does not move.
  bleedOffset: {
    marginVertical: -DISPLAY_BLEED,
  },
}))
