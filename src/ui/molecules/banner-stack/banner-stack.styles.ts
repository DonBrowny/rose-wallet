import { StyleSheet } from 'react-native-unistyles'
import { BANNER_COLORS, type BannerTone } from '../banner/banner.styles'

/** How much of each banner behind shows under the one before it. */
export const BEHIND_PEEK = 7

/** How much further in each banner behind starts, on both sides. */
export const BEHIND_INSET = 10

export const styles = StyleSheet.create((theme) => ({
  // Room under the front banner for the edges of the others.
  stack: (behind: number) => ({
    paddingBottom: behind * BEHIND_PEEK,
  }),
  // A banner behind: as wide as the inset leaves, with the fill, the edge and the corners it has in front. The front
  // one covers all of it but its foot. `depth` counts from 1, the nearest, to `behind`, the furthest.
  behind: (depth: number, behind: number, tone: BannerTone) => ({
    position: 'absolute',
    top: 0,
    left: depth * BEHIND_INSET,
    right: depth * BEHIND_INSET,
    bottom: (behind - depth) * BEHIND_PEEK,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    borderColor: theme.colors[BANNER_COLORS[tone].border],
    backgroundColor: theme.colors[BANNER_COLORS[tone].fill],
  }),
}))
