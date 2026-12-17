import { StyleSheet } from 'react-native-unistyles'

export type SurfaceTone = 'default' | 'inset' | 'selected' | 'warning' | 'danger'

export type SurfaceRadius = 'md' | 'lg'

// A card. The screens draw its edge as a 1 px border; the theme's card elevation draws a 1 px ring as
// well, so a Surface uses the border only and no elevation.
export const styles = StyleSheet.create((theme) => ({
  surface: (tone: SurfaceTone, dashed: boolean, radius: SurfaceRadius) => {
    const colors = {
      default: { backgroundColor: theme.colors.surface1, borderColor: theme.colors.lineDefault },
      inset: { backgroundColor: theme.colors.surfaceInset, borderColor: theme.colors.lineDefault },
      selected: { backgroundColor: theme.colors.surfaceSelected, borderColor: theme.colors.brandEdge },
      warning: { backgroundColor: theme.colors.warningFill, borderColor: theme.colors.warningEdge },
      danger: { backgroundColor: theme.colors.dangerFill, borderColor: theme.colors.dangerEdge },
    }[tone]

    return {
      ...colors,
      // A dashed edge marks a place to add or drop something, in any tone.
      ...(dashed ? { borderColor: theme.colors.lineStrong } : {}),
      borderStyle: dashed ? 'dashed' : 'solid',
      borderWidth: 1,
      borderRadius: theme.radius[radius],
      // Rows and pressed fills inside a card stop at its rounded corners.
      overflow: 'hidden',
    }
  },
}))
