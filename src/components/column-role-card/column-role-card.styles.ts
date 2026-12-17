import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  card: {
    rowGap: theme.legacy.gap(1),
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.legacy.gap(1),
  },
}))
