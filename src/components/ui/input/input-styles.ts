import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    width: '100%',
    gap: theme.legacy.gap(1),
  },
  inputContainer: (focused: boolean, hasError: boolean, disabled: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    gap: theme.legacy.gap(1),
    paddingHorizontal: theme.legacy.space(3),
    backgroundColor: disabled ? theme.legacy.colors.surfaceMuted : theme.legacy.colors.surface,
    borderColor: hasError
      ? theme.legacy.colors.error
      : focused
        ? theme.legacy.colors.primary
        : theme.legacy.colors.input,
    shadowColor: focused && !hasError ? theme.legacy.colors.primary : 'transparent',
    shadowOpacity: focused && !hasError ? 0.15 : 0,
    shadowRadius: focused && !hasError ? 6 : 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: focused && !hasError ? 1 : 0,
    opacity: disabled ? 0.6 : 1,
  }),
  input: {
    flex: 1,
    color: theme.legacy.colors.onSurface,
    fontFamily: theme.legacy.typography.family.regular,
    fontSize: theme.legacy.typography.size.pMd,
    lineHeight: theme.legacy.typography.line.pMd,
    letterSpacing: theme.legacy.typography.track.normal,
    paddingVertical: 0,
  },
}))
