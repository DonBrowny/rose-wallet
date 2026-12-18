/**
 * Reusable style recipes (atoms + a few molecules). Use these instead of restyling raw Views.
 * Every value comes from the theme, so all three themes work unchanged.
 * The full component list, with sizes, is in ../DESIGN_SPEC.md.
 */
import { StyleSheet } from 'react-native-unistyles';

export const surfaces = StyleSheet.create(theme => ({
  screen: { flex: 1, backgroundColor: theme.colors.bgScreen },
  card: {
    backgroundColor: theme.colors.surface1,
    borderRadius: theme.radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.colors.lineDefault,
    variants: {
      tone: {
        default: {},
        inset: { backgroundColor: theme.colors.surfaceInset },
        selected: { backgroundColor: theme.colors.surfaceSelected, borderColor: theme.colors.brandEdge },
        warning: { backgroundColor: theme.colors.warningFill, borderColor: theme.colors.warningEdge },
        danger: { backgroundColor: theme.colors.dangerFill, borderColor: theme.colors.dangerEdge },
        // Solid destructive button: the confirm action in Delete / Reset / Undo import dialogs only.
        destructive: { backgroundColor: theme.colors.actionDangerBg, borderColor: theme.colors.actionDangerBg },
      },
      dashed: { true: { borderStyle: 'dashed', borderColor: theme.colors.lineStrong }, false: {} },
    },
  },
  sheet: {
    backgroundColor: theme.colors.surface2,
    borderTopLeftRadius: theme.radius.xl,
    borderTopRightRadius: theme.radius.xl,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 22,
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: theme.colors.lineStrong, alignSelf: 'center', marginBottom: 16 },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: theme.colors.overlayScrim },
  divider: { height: 1, backgroundColor: theme.colors.lineSubtle },
}));

export const text = StyleSheet.create(theme => ({
  label: { ...theme.typography.label, color: theme.colors.textSubtle },
  amount: {
    ...theme.typography.headingM,
    color: theme.colors.textPrimary,
    fontVariant: ['tabular-nums'],
    variants: {
      size: { display: theme.typography.displayAmount, lg: theme.typography.headingL, md: {} },
      tone: { default: {}, brand: { color: theme.colors.brandOnSelected }, danger: { color: theme.colors.dangerOnBg }, warning: { color: theme.colors.warningText } },
    },
  },
  title: { ...theme.typography.title, color: theme.colors.textPrimary },
  body: { ...theme.typography.body, color: theme.colors.textMuted },
  strong: { ...theme.typography.bodyStrong, color: theme.colors.textPrimary },
  meta: { ...theme.typography.meta, color: theme.colors.textSubtle },
  raw: { ...theme.typography.mono, color: theme.colors.textSubtle },
  link: { ...theme.typography.caption, fontFamily: theme.fonts.body[500], color: theme.colors.brandLink },
}));

export const controls = StyleSheet.create(theme => ({
  /** Primary is a FILLED button. One primary per screen. */
  button: {
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: theme.radius.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    variants: {
      kind: {
        primary: { backgroundColor: theme.colors.actionPrimaryBg, borderColor: theme.colors.actionPrimaryBg },
        secondary: { backgroundColor: theme.colors.actionSecondaryBg, borderColor: theme.colors.actionSecondaryBorder },
        ghost: { backgroundColor: 'transparent', borderColor: 'transparent', paddingHorizontal: 12 },
        featured: { backgroundColor: theme.colors.actionFeaturedBg, borderColor: theme.colors.actionFeaturedBg },
        warning: { backgroundColor: theme.colors.warningFill, borderColor: theme.colors.warningEdge },
        danger: { backgroundColor: theme.colors.dangerFill, borderColor: theme.colors.dangerEdge },
      },
      pressed: { true: {}, false: {} },
      disabled: { true: { backgroundColor: theme.colors.actionDisabledBg, borderColor: theme.colors.actionDisabledBg }, false: {} },
    },
    compoundVariants: [
      { kind: 'primary', pressed: true, styles: { backgroundColor: theme.colors.actionPrimaryPressed } },
      { kind: 'secondary', pressed: true, styles: { backgroundColor: theme.colors.actionSecondaryPressed } },
      { kind: 'ghost', pressed: true, styles: { backgroundColor: theme.colors.brandHoverBg } },
    ],
  },
  /** Icon button (44×44). Selected = filled primary, so the state reads without colour-only cues. */
  iconButton: {
    width: 44, height: 44, borderRadius: theme.radius.md, alignItems: 'center', justifyContent: 'center',
    variants: {
      selected: { true: { backgroundColor: theme.colors.actionPrimaryBg }, false: { backgroundColor: 'transparent' } },
      pressed: { true: {}, false: {} },
      disabled: { true: {}, false: {} },
    },
    compoundVariants: [
      { selected: false, pressed: true, styles: { backgroundColor: theme.colors.statePressedBg } },
      { selected: true, disabled: true, styles: { backgroundColor: theme.colors.actionDisabledBg } },
    ],
  },
  /** Icon colour for iconButton: selected → actionPrimaryFg, disabled → actionDisabledFg, else textMuted. */
  iconButtonIcon: (selected: boolean, disabled: boolean) => ({
    color: disabled ? theme.colors.actionDisabledFg : selected ? theme.colors.actionPrimaryFg : theme.colors.textMuted,
  }),
  /** Native slider colours: track 4 dp. Disabled: fill and thumb actionDisabledFg on a lineDefault track. */
  sliderColors: (disabled: boolean) => ({
    minimumTrackTintColor: disabled ? theme.colors.actionDisabledFg : theme.colors.brand,
    maximumTrackTintColor: disabled ? theme.colors.lineDefault : theme.colors.sliderTrack,
    thumbTintColor: disabled ? theme.colors.actionDisabledFg : theme.colors.brand,
  }),
  skeleton: { backgroundColor: theme.colors.skeleton, borderRadius: 6 },
  buttonLabel: {
    fontFamily: theme.fonts.body[600],
    fontSize: 15,
    variants: {
      kind: {
        primary: { color: theme.colors.actionPrimaryFg },
        secondary: { color: theme.colors.actionSecondaryFg },
        ghost: { color: theme.colors.brandLink },
        featured: { color: theme.colors.actionFeaturedFg },
        warning: { color: theme.colors.warningText },
        danger: { color: theme.colors.dangerText },
        destructive: { color: theme.colors.actionDangerFg },
      },
      disabled: { true: { color: theme.colors.actionDisabledFg }, false: {} },
    },
  },
  iconButton: { width: 44, height: 44, borderRadius: theme.radius.button, alignItems: 'center', justifyContent: 'center' },
  chip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: theme.radius.chip,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    variants: {
      selected: {
        true: { borderColor: theme.colors.brandEdge, backgroundColor: theme.colors.surfaceSelected },
        false: { borderColor: theme.colors.lineStrong, backgroundColor: 'transparent' },
      },
      size: { m: {}, s: { minHeight: 30, paddingHorizontal: 11 } },
    },
  },
  chipLabel: {
    ...theme.typography.caption,
    variants: { selected: { true: { color: theme.colors.brandOnSelected }, false: { color: theme.colors.textMuted } } },
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 60,
    height: 60,
    borderRadius: theme.radius.fab,
    backgroundColor: theme.colors.actionPrimaryBg,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.elevation.fab,
  },
  input: {
    height: 46,
    paddingHorizontal: 13,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.lineStrong,
    backgroundColor: theme.mode === 'light' ? theme.colors.surface2 : theme.colors.surfaceInset,
    color: theme.colors.textPrimary,
    fontFamily: theme.fonts.body[400],
    fontSize: 14,
  },
}));

export const pill = StyleSheet.create(theme => ({
  container: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    paddingVertical: 5, paddingLeft: 8, paddingRight: 11, borderRadius: 999, borderWidth: 1,
  },
  label: { ...theme.typography.caption, fontSize: 11.5 },
}));
// usage: const c = paceColors(theme, state)  →  [pill.container, { borderColor: c.border, backgroundColor: c.bg }]

export const tile = StyleSheet.create(theme => ({
  /** Category icon tile: size 38 (rows), 36 (lists), 42–46 (cards/detail). Colours from categoryColors(). */
  box: (size: number = 38) => ({ width: size, height: size, borderRadius: theme.radius.tile, alignItems: 'center', justifyContent: 'center' }),
}));

export const expenseRow = StyleSheet.create(theme => ({
  row: {
    minHeight: theme.hitSlop.minTouchSize,
    flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 13,
    borderBottomWidth: 1, borderBottomColor: theme.colors.lineSubtle,
  },
  merchant: { ...theme.typography.bodyStrong, color: theme.colors.textPrimary },
  meta: { ...theme.typography.meta, color: theme.colors.textSubtle },
  amount: { fontFamily: theme.fonts.display[500], fontSize: 15, color: theme.colors.textPrimary, fontVariant: ['tabular-nums'] },
}));
