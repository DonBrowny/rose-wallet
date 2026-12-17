import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  cardContainer: {
    margin: theme.legacy.space(4),
  },
  header: {
    marginBottom: theme.legacy.space(2),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  contentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.legacy.gap(2),
  },
  gaugeChartContainer: {
    flex: 1,
    alignItems: 'center',
    maxWidth: '50%',
  },
  dailyAllowanceContainer: {
    marginTop: theme.legacy.space(2),
    paddingHorizontal: theme.legacy.space(2),
    width: '100%',
    alignItems: 'center',
  },
  daysLeftSkeleton: {
    marginTop: theme.legacy.space(1),
  },
}))
