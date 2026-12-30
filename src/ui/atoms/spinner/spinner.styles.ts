import { StyleSheet } from 'react-native-unistyles'

export type SpinnerSize = 'm' | 'l'

const SIZES: Record<SpinnerSize, { size: number; ring: number }> = {
  m: { size: 20, ring: 2.5 },
  l: { size: 32, ring: 3.5 },
}

// From design-handoff/html/screens/29-Import-working.html: a gaugeTrack ring with a brand quarter.
export const styles = StyleSheet.create((theme) => ({
  ring: (size: SpinnerSize) => ({
    width: SIZES[size].size,
    height: SIZES[size].size,
    borderRadius: theme.radius.chip,
    borderWidth: SIZES[size].ring,
    borderColor: theme.colors.gaugeTrack,
    borderTopColor: theme.colors.brand,
  }),
}))
