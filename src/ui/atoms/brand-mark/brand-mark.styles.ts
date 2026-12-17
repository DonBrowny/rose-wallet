import { StyleSheet } from 'react-native-unistyles'

// The brand mark is the logo, not an interface shape, so its size and corner are its own constants
// and not radius tokens (design answer on #139): 8 × 8 dp, rounded 2, in every theme.
export const BRAND_MARK_SIZE = 8
export const BRAND_MARK_CORNER = 2

export const styles = StyleSheet.create((theme) => ({
  mark: {
    width: BRAND_MARK_SIZE,
    height: BRAND_MARK_SIZE,
    borderRadius: BRAND_MARK_CORNER,
    backgroundColor: theme.colors.brand,
  },
}))
