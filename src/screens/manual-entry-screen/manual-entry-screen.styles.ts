import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
    backgroundColor: theme.colors.bgScreen,
  },
}))
