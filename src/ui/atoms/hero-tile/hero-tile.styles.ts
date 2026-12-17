import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { StyleSheet } from 'react-native-unistyles'

/**
 * brand: the onboarding hero, on surfaceSelected with a brandEdge border.
 * neutral: empty and error states (Home error, Past imports empty, Import can't open).
 * positive: a finished import. warning: a failed import.
 */
export type HeroTileTone = 'brand' | 'neutral' | 'positive' | 'warning'

/** 52 on onboarding, 56 on the empty, done and failed states. */
export type HeroTileSize = 52 | 56

// The screens draw a 26 px icon in every hero tile.
export const HERO_TILE_ICON_SIZE = 26

const TONES: Record<HeroTileTone, { fill: ColorToken; icon: ColorToken; border?: ColorToken }> = {
  brand: { fill: 'surfaceSelected', icon: 'brandLink', border: 'brandEdge' },
  neutral: { fill: 'surfaceInset', icon: 'textMuted' },
  positive: { fill: 'positiveFill', icon: 'positive' },
  warning: { fill: 'warningFill', icon: 'warningIcon' },
}

/** The icon's colour in each tone. */
export function heroTileIconColor(tone: HeroTileTone): ColorToken {
  return TONES[tone].icon
}

// From design-handoff/html/screens/01-Main.html (brand, 52) and 28, 32, 38, 39, 54 (56).
export const styles = StyleSheet.create((theme) => ({
  tile: (tone: HeroTileTone, size: HeroTileSize) => {
    const { fill, border } = TONES[tone]

    return {
      width: size,
      height: size,
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.lg,
      borderWidth: border ? 1 : 0,
      borderColor: border ? theme.colors[border] : undefined,
      backgroundColor: theme.colors[fill],
    }
  },
}))
