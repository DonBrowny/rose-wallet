import { View, type ViewProps } from 'react-native'
import { styles, type SurfaceRadius, type SurfaceTone } from './surface.styles'

export interface SurfaceProps extends ViewProps {
  /** Defaults to default: surface1 with a hairline edge. */
  tone?: SurfaceTone
  /** A dashed lineStrong edge: a place to add or drop something. */
  dashed?: boolean
  /** md for cards (the default), lg for large cards such as the swipe card. */
  radius?: SurfaceRadius
}

/** A card: background, edge and rounded corners from the theme. Padding and gap come from `style`. */
export function Surface({ tone = 'default', dashed = false, radius = 'md', style, ...rest }: SurfaceProps) {
  return (
    <View
      {...rest}
      style={[styles.surface(tone, dashed, radius), style]}
    />
  )
}
