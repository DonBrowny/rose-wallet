import { StyleSheet } from 'react-native-unistyles'

export type SpikeButtonVariant = 'filled' | 'outlined'

export const styles = StyleSheet.create((theme) => ({
  container: (variant: SpikeButtonVariant, disabled: boolean) => ({
    alignSelf: 'flex-start',
    paddingHorizontal: theme.legacy.space(5),
    paddingVertical: theme.legacy.space(3),
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.legacy.colors.primary,
    backgroundColor: variant === 'filled' ? theme.legacy.colors.primary : 'transparent',
    opacity: disabled ? 0.5 : 1,
  }),
  label: (variant: SpikeButtonVariant) => ({
    fontFamily: theme.legacy.typography.family.bold,
    fontSize: theme.legacy.typography.size.pMd,
    lineHeight: theme.legacy.typography.line.pMd,
    color: variant === 'filled' ? theme.legacy.colors.surface : theme.legacy.colors.primary,
  }),
}))
