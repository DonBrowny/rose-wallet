import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: (isSelected: boolean, disabled: boolean) => ({
    paddingHorizontal: theme.legacy.space(3),
    paddingVertical: theme.legacy.space(1),
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.legacy.colors.primary,
    backgroundColor: isSelected ? theme.legacy.colors.primary : 'transparent',
    opacity: disabled ? 0.5 : 1,
    overflow: 'hidden' as const,
  }),
}))
