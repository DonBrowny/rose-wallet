import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/42-Import-tb-columns.html: bars 3 high, 6 apart; done in brand, to
// do in gaugeTrack; the label 9 under the bars. The first Atoms board block draws to do in lineStrong;
// the screens (and the board's own Step indicator) draw gaugeTrack, and the screens win.
export const styles = StyleSheet.create((theme) => ({
  bars: (width: number | undefined) => ({
    width,
    flexDirection: 'row',
    gap: 6,
  }),
  bar: (done: boolean) => ({
    flex: 1,
    height: 3,
    borderRadius: theme.radius.chip,
    backgroundColor: done ? theme.colors.brand : theme.colors.gaugeTrack,
  }),
  label: {
    marginTop: 9,
  },
}))
