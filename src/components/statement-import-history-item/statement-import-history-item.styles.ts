import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  card: {
    rowGap: theme.legacy.gap(1),
  },
  title: {
    rowGap: theme.legacy.space(0.5),
  },
}))
