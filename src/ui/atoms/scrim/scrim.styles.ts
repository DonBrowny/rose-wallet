import { StyleSheet } from 'react-native-unistyles'

const FILL = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const

export const styles = StyleSheet.create((theme) => ({
  scrim: {
    ...FILL,
    backgroundColor: theme.colors.overlayScrim,
  },
  clear: FILL,
}))
