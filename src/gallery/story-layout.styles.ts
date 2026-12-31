import { StyleSheet } from 'react-native-unistyles'

/** What a phone has beside a story: its own bars and the gallery's. */
const AROUND_STORY = 173

/**
 * The height of a story that is a whole screen: `height` on the reference emulator, where the baselines are recorded,
 * and less on a phone that has no room for it, so that its foot is always in view.
 */
export const screenFrame = (height: number, screenHeight: number) => Math.min(height, screenHeight - AROUND_STORY)

export const styles = StyleSheet.create((theme) => ({
  scroll: {
    flex: 1,
  },
  content: {
    gap: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
  },
  section: {
    gap: theme.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
}))
