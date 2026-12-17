import { StyleSheet } from 'react-native-unistyles'

export type DividerOrientation = 'horizontal' | 'vertical'

export const styles = StyleSheet.create((theme) => ({
  divider: (orientation: DividerOrientation) => ({
    backgroundColor: theme.colors.lineSubtle,
    ...(orientation === 'horizontal' ? { height: 1, alignSelf: 'stretch' } : { width: 1, alignSelf: 'stretch' }),
  }),
}))
