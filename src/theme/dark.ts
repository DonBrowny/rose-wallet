import { legacy } from './legacy'
import type { AppTheme } from './light'
import { spacing, typography } from './scales'

// Card hairlines. elevation.card draws its 1 px ring in it, and elevation.dialog its outline.
const lineDefault = '#304255'
// Meta text, and decorative icons. categoryNeutral draws the neutral category tile in them.
const textSubtle = '#999ca1'
const iconSubtle = '#7d8aa0'

export const dark = {
  name: 'Dark',
  mode: 'dark' as 'light' | 'dark',
  colors: {
    bgCanvas: '#000814', // behind the app / outermost ground
    bgScreen: '#010d1e', // app screen background
    surface1: '#001533', // cards, strips, tiles on the screen
    surface2: '#0a1f3d', // raised: sheets, swipe cards
    surfaceInset: '#000f24', // wells: raw SMS text, drop zones
    skeleton: '#243143', // loading blocks (SkeletonBlock)
    surfaceSelected: '#00215e', // selected chips, icon tiles, info banners
    lineSubtle: '#263953', // row dividers
    lineDefault, // card hairlines
    lineStrong: '#425a75', // inputs, strong edges, budget line
    textPrimary: '#ffffff', // amounts, titles, body
    textSecondary: '#e6e7e8', // values in lists
    textMuted: '#ccced0', // supporting copy
    textSubtle, // meta, labels (≥4.5:1)
    iconSubtle, // chevrons, decorative icons only (≥3:1), never body text
    amountPlaceholder: iconSubtle, // empty value in a large amount display (44 dp and up) only
    brand: '#1c6cff',
    brandHover: '#0f5ef2',
    brandPressed: '#1557d6',
    brandLink: '#6fa2ff', // links, accent icons, ghost buttons
    brandOnSelected: '#b9d1ff', // text on surfaceSelected
    brandSoft: '#e3edff',
    brandEdge: '#0b3a96', // selected borders
    brandHoverBg: '#001a4a', // ghost hover/pressed fill
    statePressedBg: '#123169', // pressed fill of icon buttons and rows
    actionPrimaryBg: '#1c6cff', // the filled primary button and the FAB
    actionPrimaryFg: '#ffffff',
    actionPrimaryHover: '#0f5ef2',
    actionPrimaryPressed: '#1557d6',
    actionSecondaryBg: 'transparent',
    actionSecondaryFg: '#ffffff',
    actionSecondaryBorder: '#ffffff',
    actionSecondaryHover: '#0a1f3d',
    actionSecondaryPressed: '#11263b',
    actionFeaturedBg: '#ffffff', // one highlighted action per flow (e.g. Set a budget)
    actionFeaturedFg: '#000814',
    actionDisabledBg: '#21344f',
    actionDisabledFg: '#7d8aa0',
    actionDangerBg: '#d92d20', // solid destructive button (Delete, Reset, Undo import)
    actionDangerFg: '#ffffff',
    positive: '#00cc4b', // under pace
    positiveFill: '#00250f',
    positiveEdge: '#00602a',
    positiveText: '#8dffb5',
    warning: '#ff8833', // over pace (spending faster than the month allows)
    warningFill: '#2b1405',
    warningEdge: '#6b3410',
    warningText: '#ffd9b8',
    warningIcon: '#ffa366',
    danger: '#ff4433', // over budget (budget is gone) and errors
    dangerFill: '#2e0a06',
    dangerEdge: '#7a2016',
    dangerText: '#ffc4bd',
    dangerIcon: '#ff6a5c',
    dangerOnBg: '#ff8f85', // over-budget text directly on a surface
    gaugeTrack: '#0a1f3d', // empty arc and progress track
    sliderTrack: '#556b84', // empty part of a slider (≥3:1)
    gaugeStart: '#1557d6',
    gaugeMid: '#1c6cff',
    gaugeEnd: '#6fa2ff',
    overlayScrim: 'rgba(0,8,20,.74)', // behind every bottom sheet
  },
  // Category colours by slot. icon is the glyph colour, tint the tile background.
  categories: [
    { icon: '#ff5cbb', tint: '#3a0a28' }, // 1: Food & dining
    { icon: '#a8c45a', tint: '#1c2410' }, // 2: Groceries
    { icon: '#33bdff', tint: '#00243a' }, // 3: Transport
    { icon: '#a9c4ef', tint: '#0f2035' }, // 4: Bills (DESIGN-TODO item 16)
    { icon: '#b86cf0', tint: '#24103a' }, // 5: Shopping
    { icon: '#ef8496', tint: '#34121a' }, // 6: Health
    { icon: '#ffd633', tint: '#332900' }, // 7: Entertainment
    { icon: '#ccced0', tint: '#11263b' }, // 8: Rent & home
    { icon: '#ff8ad0', tint: '#3a0a28' }, // 9: Gifts
    { icon: '#33d675', tint: '#003314' }, // 10: Learning
  ],
  // Other and Uncategorized: an outline tile with no fill, so it cannot be taken for a category colour
  // (design-request/RESPONSE-neutral-category-tile.md).
  categoryNeutral: { icon: textSubtle, border: iconSubtle, tint: 'transparent' },
  // Font names as embedded by the expo-font plugin.
  fonts: {
    display: { 500: 'SpaceGrotesk_500Medium', 600: 'SpaceGrotesk_600SemiBold' },
    body: { 300: 'Inter_300Light', 400: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold' },
    mono: 'IBMPlexMono_500Medium',
    bodyWeight: 300 as 300 | 400,
  },
  radius: { sm: 8, md: 12, lg: 24, xl: 40, button: 16, chip: 20, tile: 12, fab: 16 },
  elevation: {
    card: {
      boxShadow: `inset 4px 4px 8px rgba(255,255,255,.08),inset 4px 4px 16px -4px rgba(255,255,255,.16),inset -4px -4px 16px -4px rgba(0,0,0,.2),0 0 0 1px ${lineDefault}`,
    },
    pressed: { boxShadow: 'inset -4px -4px 16px -4px rgba(0,0,0,.2)' },
    selected: { boxShadow: 'inset 0 0 12px rgba(28,108,255,.08),inset 0 -4px 8px rgba(0,0,0,.32),0 0 0 1px #0b3a96' },
    // Under a dialog or a toast: a shadow and a lineDefault outline.
    // The outline is a border, not a 1 px shadow ring: Android 7 and 8 draw no boxShadow at all (#98).
    dialog: { boxShadow: '0 20px 50px rgba(0,0,0,.5)', borderWidth: 1, borderColor: lineDefault },
    fab: { boxShadow: 'none' },
  },
  typography,
  spacing,
  legacy,
} satisfies AppTheme
