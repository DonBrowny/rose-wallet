import { legacy } from './legacy'
import { spacing, typography } from './scales'

// Token values come from design-handoff/unistyles/theme.ts and the theme boards. Change a token
// in all three theme files together: dark.ts and extra-dark.ts must keep this file's shape.

// Card hairlines. elevation.card draws its 1 px ring in it, and elevation.dialog its outline.
const lineDefault = '#cac0b0'
// Meta text, and decorative icons. categoryNeutral draws the neutral category tile in them.
const textSubtle = '#57605e'
const iconSubtle = '#857f73'

export const light = {
  name: 'Light',
  mode: 'light' as 'light' | 'dark',
  colors: {
    bgCanvas: '#ebe3d3', // behind the app / outermost ground
    bgScreen: '#f6f1e7', // app screen background
    surface1: '#fffdf8', // cards, strips, tiles on the screen
    surface2: '#ffffff', // raised: sheets, swipe cards
    surfaceInset: '#efe8da', // wells: raw SMS text, drop zones
    skeleton: '#e0d9cc', // loading blocks (SkeletonBlock)
    surfaceSelected: '#dcebe8', // selected chips, icon tiles, info banners
    lineSubtle: '#d9d1c3', // row dividers
    lineDefault, // card hairlines
    lineStrong: '#a99d88', // inputs, strong edges, budget line
    textPrimary: '#14211f', // amounts, titles, body
    textSecondary: '#2e3d3b', // values in lists
    textMuted: '#4c5856', // supporting copy
    textSubtle, // meta, labels (≥4.5:1)
    iconSubtle, // chevrons, decorative icons only (≥3:1), never body text
    amountPlaceholder: iconSubtle, // empty value in a large amount display (44 dp and up) only
    brand: '#234e4b',
    brandHover: '#1b3f3c',
    brandPressed: '#143230',
    brandLink: '#1f5f59', // links, accent icons, ghost buttons
    brandOnSelected: '#163a37', // text on surfaceSelected
    brandSoft: '#eaf3f1',
    brandEdge: '#7fa9a3', // selected borders
    brandHoverBg: '#e6f0ee', // ghost hover/pressed fill
    statePressedBg: '#cbd8d6', // pressed fill of icon buttons and rows
    actionPrimaryBg: '#234e4b', // the filled primary button and the FAB
    actionPrimaryFg: '#f6f1e7',
    actionPrimaryHover: '#1b3f3c',
    actionPrimaryPressed: '#143230',
    actionSecondaryBg: '#fffdf8',
    actionSecondaryFg: '#234e4b',
    actionSecondaryBorder: '#a99d88',
    actionSecondaryHover: '#f2ece0',
    actionSecondaryPressed: '#e8e0d0',
    actionFeaturedBg: '#ec6745', // one highlighted action per flow (e.g. Set a budget)
    actionFeaturedFg: '#14211f',
    actionDisabledBg: '#dcd5c7',
    actionDisabledFg: '#8c8475',
    actionDangerBg: '#b42318', // solid destructive button (Delete, Reset, Undo import)
    actionDangerFg: '#ffffff',
    positive: '#4a8a2c', // under pace
    positiveFill: '#e6f1dc',
    positiveEdge: '#a9c98f',
    positiveText: '#2f5f17',
    warning: '#ec6745', // over pace (spending faster than the month allows)
    warningFill: '#feecdc',
    warningEdge: '#f2b48c',
    warningText: '#86380f',
    warningIcon: '#c84a29',
    danger: '#b42318', // over budget (budget is gone) and errors
    dangerFill: '#f9dcde',
    dangerEdge: '#e09aa1',
    dangerText: '#8a1a10',
    dangerIcon: '#b42318',
    dangerOnBg: '#a3201a', // over-budget text directly on a surface
    gaugeTrack: '#e7dfd0', // empty arc and progress track
    sliderTrack: '#958a78', // empty part of a slider (≥3:1)
    gaugeStart: '#234e4b',
    gaugeMid: '#3f7a73',
    gaugeEnd: '#7fb5ac',
    overlayScrim: 'rgba(20,33,31,.42)', // behind every bottom sheet
  },
  // Category colours by slot. icon is the glyph colour, tint the tile background.
  categories: [
    { icon: '#a24826', tint: '#fbe5dc' }, // 1: Food & dining
    { icon: '#477026', tint: '#e6efd9' }, // 2: Groceries
    { icon: '#2b6a8a', tint: '#dcecf3' }, // 3: Transport
    { icon: '#76632a', tint: '#f1e8cf' }, // 4: Bills
    { icon: '#7a4b8c', tint: '#efe2f3' }, // 5: Shopping
    { icon: '#9b3b55', tint: '#f6dde4' }, // 6: Health
    { icon: '#7d6410', tint: '#f6ecc8' }, // 7: Entertainment
    { icon: '#55625f', tint: '#ebe6dc' }, // 8: Rent & home
    { icon: '#a63b73', tint: '#f7dff0' }, // 9: Gifts
    { icon: '#2f6f6a', tint: '#dcefec' }, // 10: Learning
  ],
  // Other and Uncategorized: an outline tile with no fill, so it cannot be taken for a category colour
  // (design-request/RESPONSE-neutral-category-tile.md).
  categoryNeutral: { icon: textSubtle, border: iconSubtle, tint: 'transparent' },
  // Font names as embedded by the expo-font plugin.
  fonts: {
    display: { 500: 'Fraunces_500Medium', 600: 'Fraunces_600SemiBold' },
    body: { 300: 'Inter_300Light', 400: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold' },
    mono: 'IBMPlexMono_500Medium',
    bodyWeight: 400 as 300 | 400,
  },
  radius: { sm: 6, md: 10, lg: 16, xl: 24, button: 12, chip: 999, tile: 12, fab: 18 },
  elevation: {
    card: { boxShadow: `0 1px 2px rgba(35,78,75,.06),0 0 0 1px ${lineDefault}` },
    pressed: { boxShadow: 'inset 0 1px 2px rgba(35,78,75,.12)' },
    selected: { boxShadow: '0 0 0 2px #7fa9a3' },
    // Under a dialog or a toast. The dark themes outline it with a border; Light has none.
    dialog: { boxShadow: '0 20px 50px rgba(35,78,75,.28)', borderWidth: 0, borderColor: 'transparent' },
    fab: { boxShadow: '0 8px 20px rgba(35,78,75,.25)' },
  },
  typography,
  spacing,
  legacy,
}

/** The shape every theme has. */
export type AppTheme = typeof light
