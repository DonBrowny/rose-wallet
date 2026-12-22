import { StyleSheet } from 'react-native-unistyles'

export type StepState = 'done' | 'now' | 'todo'

export const DONE_ICON_SIZE = 13

// From design-handoff/html/screens/29-Import-working.html: rows 10 above and below, a 20 dp marker 12 before
// the label (14 px at 500, so body), the detail 12 px (meta) in textMuted 3 below. Done is a filled circle
// with a check (drawn in positive), running a gaugeTrack ring with a brand quarter, to do a lineDefault ring.
export const styles = StyleSheet.create((theme) => ({
  list: {
    paddingTop: 4,
    paddingHorizontal: 2,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    paddingVertical: 10,
  },
  markerFrame: {
    paddingTop: 1,
  },
  marker: (state: StepState) => ({
    width: 20,
    height: 20,
    borderRadius: theme.radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
    ...(state === 'done'
      ? { backgroundColor: theme.colors.positive }
      : state === 'now'
        ? {
            borderWidth: 2.5,
            borderColor: theme.colors.gaugeTrack,
            borderTopColor: theme.colors.brand,
          }
        : { borderWidth: 2, borderColor: theme.colors.lineDefault }),
  }),
  text: {
    flex: 1,
  },
  detail: {
    marginTop: 3,
  },
}))
