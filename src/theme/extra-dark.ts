import { legacy } from './legacy'
import type { AppTheme } from './light'
import { spacing, typography } from './scales'

// Card hairlines. elevation.card draws its 1 px ring in it, and elevation.dialog its outline.
const lineDefault = '#414344'
// Meta text, and decorative icons. categoryNeutral draws the neutral category tile in them.
const textSubtle = '#8d969e'
const iconSubtle = '#6e7175'

export const extraDark = {
  name: 'Extra dark',
  mode: 'dark' as 'light' | 'dark',
  colors: {
    bgCanvas: '#000000', // behind the app / outermost ground
    bgScreen: '#0a0a0a', // app screen background
    surface1: '#16181a', // cards, strips, tiles on the screen
    surface2: '#1f2226', // raised: sheets, swipe cards
    surfaceInset: '#111315', // wells: raw SMS text, drop zones
    skeleton: '#313334', // loading blocks (SkeletonBlock)
    surfaceSelected: '#1a1d4d', // selected chips, icon tiles, info banners
    lineSubtle: '#373a3d', // row dividers
    lineDefault, // card hairlines
    lineStrong: '#575a5c', // inputs, strong edges, budget line
    textPrimary: '#ffffff', // amounts, titles, body
    textSecondary: '#e2e2e7', // values in lists
    textMuted: '#b8b9bb', // supporting copy
    textSubtle, // meta, labels (≥4.5:1)
    iconSubtle, // chevrons, decorative icons only (≥3:1), never body text
    amountPlaceholder: iconSubtle, // empty value in a large amount display (44 dp and up) only
    brand: '#494fdf',
    brandHover: '#4f55f1',
    brandPressed: '#3a40c4',
    brandLink: '#8f94f5', // links, accent icons, ghost buttons
    brandOnSelected: '#c4c7fa', // text on surfaceSelected
    brandSoft: '#e4e5fc',
    brandEdge: '#2c3190', // selected borders
    brandHoverBg: '#121433', // ghost hover/pressed fill
    statePressedBg: '#2e315c', // pressed fill of icon buttons and rows
    actionPrimaryBg: '#ffffff', // the filled primary button and the FAB
    actionPrimaryFg: '#000000',
    actionPrimaryHover: '#e2e2e7',
    actionPrimaryPressed: '#c9c9cd',
    actionSecondaryBg: '#16181a',
    actionSecondaryFg: '#ffffff',
    actionSecondaryBorder: '#16181a',
    actionSecondaryHover: '#1f2226',
    actionSecondaryPressed: '#2a2c2e',
    actionFeaturedBg: '#494fdf', // one highlighted action per flow (e.g. Set a budget)
    actionFeaturedFg: '#ffffff',
    actionDisabledBg: '#323539',
    actionDisabledFg: '#6e7175',
    actionDangerBg: '#d0303f', // solid destructive button (Delete, Reset, Undo import)
    actionDangerFg: '#ffffff',
    positive: '#00a87e', // under pace
    positiveFill: '#03241c',
    positiveEdge: '#0b4a3a',
    positiveText: '#7ee0c3',
    warning: '#ec7e00', // over pace (spending faster than the month allows)
    warningFill: '#2a1a05',
    warningEdge: '#6b3a00',
    warningText: '#ffd8a8',
    warningIcon: '#ffa53d',
    danger: '#e23b4a', // over budget (budget is gone) and errors
    dangerFill: '#2e0d11',
    dangerEdge: '#7a1e28',
    dangerText: '#ffc2c8',
    dangerIcon: '#ff6b78',
    dangerOnBg: '#ff8f99', // over-budget text directly on a surface
    gaugeTrack: '#1f2226', // empty arc and progress track
    sliderTrack: '#696c6e', // empty part of a slider (≥3:1)
    gaugeStart: '#3a40c4',
    gaugeMid: '#494fdf',
    gaugeEnd: '#8f94f5',
    overlayScrim: 'rgba(0,0,0,.72)', // behind every bottom sheet
  },
  // Category colours by slot. icon is the glyph colour, tint the tile background.
  categories: [
    { icon: '#ff8a9e', tint: '#3a1119' }, // 1: Food & dining
    { icon: '#3fd4a8', tint: '#06291f' }, // 2: Groceries
    { icon: '#5aa8ff', tint: '#0b2340' }, // 3: Transport
    { icon: '#f2c94c', tint: '#2e2606' }, // 4: Bills
    { icon: '#8f94f5', tint: '#1a1d4d' }, // 5: Shopping
    { icon: '#7fd36b', tint: '#142a0b' }, // 6: Health
    { icon: '#c9a196', tint: '#2b1f1b' }, // 7: Entertainment
    { icon: '#c9c9cd', tint: '#1f2226' }, // 8: Rent & home
    { icon: '#f5a3c7', tint: '#3a1529' }, // 9: Gifts
    { icon: '#4fc3e8', tint: '#062b36' }, // 10: Learning
  ],
  // Other and Uncategorized: an outline tile with no fill, so it cannot be taken for a category colour
  // (design-request/RESPONSE-neutral-category-tile.md).
  categoryNeutral: { icon: textSubtle, border: iconSubtle, tint: 'transparent' },
  // Font names as embedded by the expo-font plugin.
  fonts: {
    display: { 500: 'InterTight_500Medium', 600: 'InterTight_600SemiBold' },
    body: { 300: 'Inter_300Light', 400: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold' },
    mono: 'IBMPlexMono_500Medium',
    bodyWeight: 400 as 300 | 400,
  },
  radius: { sm: 8, md: 12, lg: 20, xl: 28, button: 999, chip: 999, tile: 12, fab: 999 },
  elevation: {
    card: { boxShadow: `0 0 0 1px ${lineDefault}` },
    pressed: { boxShadow: 'none' },
    selected: { boxShadow: '0 0 0 1px #3a40c4' },
    // Under a dialog or a toast: a lineDefault outline only, as a shadow does not show on black.
    // The outline is a border, not a 1 px shadow ring: Android 7 and 8 draw no boxShadow at all (#98).
    dialog: { boxShadow: 'none', borderWidth: 1, borderColor: lineDefault },
    fab: { boxShadow: 'none' },
  },
  typography,
  spacing,
  legacy,
} satisfies AppTheme
