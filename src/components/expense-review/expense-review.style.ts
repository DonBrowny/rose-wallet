import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    backgroundColor: theme.legacy.colors.surface,
    borderRadius: 20,
    overflow: 'hidden',
    ...theme.legacy.elevation[2],
  },
  amountSection: {
    alignItems: 'center',
    paddingVertical: theme.legacy.space(5),
    paddingHorizontal: theme.legacy.space(4),
    backgroundColor: theme.legacy.colors.primary,
  },
  amountLabel: {
    marginBottom: theme.legacy.space(1),
  },
  amount: {
    color: theme.legacy.colors.surface,
  },
  merchantDetected: {
    marginTop: theme.legacy.space(2),
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.legacy.space(1),
  },
  merchantText: { color: theme.legacy.colors.surface, opacity: 0.8 },
  smsSection: {
    padding: theme.legacy.space(4),
    borderBottomWidth: 1,
    borderBottomColor: theme.legacy.colors.grey1,
  },
  smsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.legacy.space(2),
    marginBottom: theme.legacy.space(3),
  },
  smsIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: theme.legacy.colors.accentBlue,
    justifyContent: 'center',
    alignItems: 'center',
  },
  smsMeta: {
    flex: 1,
  },
  smsBody: {
    backgroundColor: theme.legacy.colors.grey0,
    borderRadius: 12,
    padding: theme.legacy.space(3),
    lineHeight: 22,
  },
  inputsSection: {
    padding: theme.legacy.space(4),
    gap: theme.legacy.space(3),
  },
  inputRow: {
    flexDirection: 'row',
    gap: theme.legacy.space(3),
  },
  inputHalf: {
    flex: 1,
  },
}))
