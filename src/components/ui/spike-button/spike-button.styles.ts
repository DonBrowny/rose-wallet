import { StyleSheet } from 'react-native-unistyles'

export type SpikeButtonVariant = 'filled' | 'outlined'

export const styles = StyleSheet.create((theme) => ({
  container: (variant: SpikeButtonVariant, disabled: boolean) => ({
    alignSelf: 'flex-start',
    paddingHorizontal: theme.space(5),
    paddingVertical: theme.space(3),
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    backgroundColor: variant === 'filled' ? theme.colors.primary : 'transparent',
    opacity: disabled ? 0.5 : 1,
  }),
  label: (variant: SpikeButtonVariant) => ({
    fontFamily: theme.typography.family.bold,
    fontSize: theme.typography.size.pMd,
    lineHeight: theme.typography.line.pMd,
    color: variant === 'filled' ? theme.colors.surface : theme.colors.primary,
  }),
}))
