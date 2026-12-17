import { PATTERN_STATUS } from '@/db/schema'
import { type DistinctPattern } from '@/types/sms/transaction'
import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  cardContainer: {
    display: 'flex',
    backgroundColor: theme.legacy.colors.grey1,
    borderRadius: 24,
    margin: 0,
    padding: 16,
    rowGap: 8,
    ...theme.legacy.elevation[2],
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusPill: (status: DistinctPattern['status']) => ({
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    gap: 6,
    backgroundColor:
      status === PATTERN_STATUS.Approved
        ? theme.legacy.colors.accentGreen
        : status === PATTERN_STATUS.Rejected
          ? theme.legacy.colors.accentRed
          : theme.legacy.colors.accentOrange,
  }),
  statusIcon: {
    marginRight: 2,
    color: theme.legacy.colors.onSurface,
  },
  footer: {
    width: '100%',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'flex-end',
  },
}))
