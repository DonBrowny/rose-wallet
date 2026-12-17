import type { DimensionValue } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

/**
 * The corner of a block, as screen 26 draws them: `sm` for lines of text (6; the 8 under the amount
 * rounds to sm too), `md` for cards, `tile` for an icon tile, `chip` for a pill.
 */
export type SkeletonRadius = 'sm' | 'md' | 'tile' | 'chip'

export const styles = StyleSheet.create((theme) => ({
  // The skeleton token, as the spec's contrast round set it (the ticket names surfaceInset).
  block: (width: DimensionValue, height: number, radius: SkeletonRadius) => ({
    width,
    height,
    borderRadius: theme.radius[radius],
    backgroundColor: theme.colors.skeleton,
  }),
}))
