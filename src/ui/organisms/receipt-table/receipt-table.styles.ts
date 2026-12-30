import { StyleSheet } from 'react-native-unistyles'

// From screens 92 to 94: a surfaceInset table, with a paper that keeps its own colours. Its hairlines are the view's,
// which draws them around a skeleton too.
export const styles = StyleSheet.create((theme) => ({
  table: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: theme.colors.surfaceInset,
  },
  touch: {
    flex: 1,
  },
  paper: (width: number) => ({
    position: 'absolute',
    top: 0,
    left: 0,
    width,
    transformOrigin: [0, 0, 0],
  }),
  page: (top: number, height: number) => ({
    position: 'absolute',
    top,
    left: 0,
    right: 0,
    height,
    backgroundColor: theme.colors.skeleton,
  }),
  image: {
    width: '100%',
    height: '100%',
  },
}))
