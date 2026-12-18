/**
 * Rose Wallet — design themes (generated from the design canvas; do not hand-edit values here,
 * change them on the canvas and regenerate, or edit all three themes together).
 *
 * Three themes share ONE shape: every screen reads only these names, so switching theme is
 * UnistylesRuntime.setTheme('light' | 'dark' | 'extraDark') — nothing else changes.
 *
 * Generic tokens only (colour, type, space, radius, elevation). Product things — category names,
 * icons, pace states, budget maths — live in ./expense-tokens.ts.
 */

export const extraDark = {
  name: 'Extra dark',
  mode: 'dark' as 'light' | 'dark',
  colors: {
    bgCanvas: '#000000', // behind the app / outermost ground
    bgScreen: '#0a0a0a', // app screen background
    surface1: '#16181a', // cards, strips, tiles on the screen
    surface2: '#1f2226', // raised: sheets, swipe cards
    surfaceInset: '#111315', // wells: raw SMS text, drop zones
    surfaceSelected: '#1a1d4d', // selected chips, icon tiles, info banners
    lineSubtle: '#373a3d', // row dividers (screen, cards and sheets)
    lineDefault: '#414344', // card edges, field borders
    lineStrong: '#575a5c', // unselected chip borders, radio rings
    textPrimary: '#ffffff', // amounts, titles, body
    textSecondary: '#e2e2e7', // values in lists
    textMuted: '#b8b9bb', // supporting copy
    textSubtle: '#8d969e', // meta, labels (≥4.5:1)
    iconSubtle: '#6e7175', // chevrons, decorative icons only (≥3:1) — never body text
    brand: '#494fdf', // brand colour
    brandHover: '#4f55f1',
    brandPressed: '#3a40c4',
    brandLink: '#8f94f5', // links, accent icons, ghost buttons
    brandOnSelected: '#c4c7fa', // text on surface.selected
    brandSoft: '#e4e5fc',
    brandEdge: '#2c3190', // selected borders
    brandHoverBg: '#121433', // ghost hover/pressed fill
    actionPrimaryBg: '#ffffff', // THE filled primary button / FAB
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
    actionDangerBg: '#d0303f', // solid destructive button (Delete, Reset, Undo import); white text ≥4.5:1
    actionDangerFg: '#ffffff',
    sliderTrack: '#696c6e', // empty part of a slider (≥3:1 on bg, surface1, surface2)
    statePressedBg: '#2e315c', // pressed fill of icon buttons and rows (plus ripple)
    skeleton: '#313334', // loading placeholder blocks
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
    gaugeTrack: '#1f2226', // empty arc of the budget gauge and thin progress bars
    gaugeStart: '#3a40c4',
    gaugeMid: '#494fdf',
    gaugeEnd: '#8f94f5',
    overlayScrim: 'rgba(0,0,0,.72)', // behind every bottom sheet
  },
  /** Category palette, by slot. expense-tokens.ts maps each category to a slot. icon = glyph colour, tint = tile background. */
  categories: [
    { icon: '#ff8a9e', tint: '—' }, // 1: Food & dining
    { icon: '#3fd4a8', tint: '—' }, // 2: Groceries
    { icon: '#5aa8ff', tint: '—' }, // 3: Transport
    { icon: '#f2c94c', tint: '—' }, // 4: Bills
    { icon: '#8f94f5', tint: '—' }, // 5: Shopping
    { icon: '#7fd36b', tint: '—' }, // 6: Health
    { icon: '#c9a196', tint: '—' }, // 7: Entertainment
    { icon: '#c9c9cd', tint: '—' }, // 8: Rent & home
    { icon: '#f5a3c7', tint: '—' }, // 9: Gifts
    { icon: '#4fc3e8', tint: '—' }, // 10: Learning
  ],
  /** Font family names as registered by @expo-google-fonts (useFonts). Load these before first render. */
  fonts: {
    display: { 500: 'InterTight_500Medium', 600: 'InterTight_600SemiBold' },
    body: { 300: 'Inter_300Light', 400: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold', 700: 'Inter_700Bold' },
    mono: 'monospace',
    bodyWeight: 400,
  },
  typography: {
    displayAmount: { fontFamily: 'InterTight_500Medium', fontSize: 48, lineHeight: 60, letterSpacing: -0.48 }, // Inter Tight 48 / 500 / −0.48px
    headingXl: { fontFamily: 'InterTight_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.32 }, // Inter Tight 32 / 500
    headingL: { fontFamily: 'InterTight_500Medium', fontSize: 24, lineHeight: 30, letterSpacing: 0 }, // Inter Tight 24 / 500
    headingM: { fontFamily: 'InterTight_500Medium', fontSize: 20, lineHeight: 25, letterSpacing: 0 }, // Inter Tight 20 / 500
    title: { fontFamily: 'Inter_600SemiBold', fontSize: 16, lineHeight: 20, letterSpacing: 0.16 }, // Inter 16 / 600
    body: { fontFamily: 'Inter_400Regular', fontSize: 16, lineHeight: 25, letterSpacing: 0.24 }, // Inter 16 / 400 / 1.5
    bodyStrong: { fontFamily: 'Inter_500Medium', fontSize: 14, lineHeight: 18, letterSpacing: 0 }, // Inter 14 / 500
    caption: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 16, letterSpacing: 0 }, // Inter 13 / 400
    meta: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 15, letterSpacing: 0 }, // Inter 12 / 400
    label: { fontFamily: 'Inter_600SemiBold', fontSize: 12, lineHeight: 15, letterSpacing: 0.72, textTransform: 'uppercase' as const }, // Inter 12 / 600 / +0.06em caps
    mono: { fontFamily: 'monospace', fontSize: 12, lineHeight: 19, letterSpacing: 0 }, // ui-monospace 12 / 1.55
  },
  spacing: { xxs: 4, xs: 6, sm: 8, md: 14, lg: 16, xl: 24, xxl: 32, xxxl: 48 },
  radius: { sm: 8, md: 12, lg: 20, xl: 28, button: 999, chip: 999, tile: 12, fab: 999 },
  /** RN 0.76+ (New Architecture) supports CSS-style boxShadow, including inset. On older RN, use the border only. */
  elevation: {
    card: { boxShadow: '0 0 0 1px #2a2c2e' },
    pressed: { boxShadow: 'none' },
    selected: { boxShadow: '0 0 0 1px #3a40c4' },
    fab: { boxShadow: 'none' },
  },
  hitSlop: { minTouchSize: 44 },
};

export const dark = {
  name: 'Dark',
  mode: 'dark' as 'light' | 'dark',
  colors: {
    bgCanvas: '#000814', // behind the app / outermost ground
    bgScreen: '#010d1e', // app screen background
    surface1: '#001533', // cards, strips, tiles on the screen
    surface2: '#0a1f3d', // raised: sheets, swipe cards
    surfaceInset: '#000f24', // wells: raw SMS text, drop zones
    surfaceSelected: '#00215e', // selected chips, icon tiles, info banners
    lineSubtle: '#263953', // row dividers (screen, cards and sheets)
    lineDefault: '#304255', // card edges, field borders
    lineStrong: '#425a75', // unselected chip borders, radio rings
    textPrimary: '#ffffff', // amounts, titles, body
    textSecondary: '#e6e7e8', // values in lists
    textMuted: '#ccced0', // supporting copy
    textSubtle: '#999ca1', // meta, labels (≥4.5:1)
    iconSubtle: '#7d8aa0', // chevrons, decorative icons only (≥3:1) — never body text
    brand: '#1c6cff', // brand colour
    brandHover: '#0f5ef2',
    brandPressed: '#1557d6',
    brandLink: '#6fa2ff', // links, accent icons, ghost buttons
    brandOnSelected: '#b9d1ff', // text on surface.selected
    brandSoft: '#e3edff',
    brandEdge: '#0b3a96', // selected borders
    brandHoverBg: '#001a4a', // ghost hover/pressed fill
    actionPrimaryBg: '#1c6cff', // THE filled primary button / FAB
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
    actionDangerBg: '#d92d20', // solid destructive button (Delete, Reset, Undo import); white text ≥4.5:1
    actionDangerFg: '#ffffff',
    sliderTrack: '#556b84', // empty part of a slider (≥3:1 on bg, surface1, surface2)
    statePressedBg: '#123169', // pressed fill of icon buttons and rows (plus ripple)
    skeleton: '#243143', // loading placeholder blocks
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
    gaugeTrack: '#0a1f3d', // empty arc of the budget gauge and thin progress bars
    gaugeStart: '#1557d6',
    gaugeMid: '#1c6cff',
    gaugeEnd: '#6fa2ff',
    overlayScrim: 'rgba(0,8,20,.74)', // behind every bottom sheet
  },
  /** Category palette, by slot. expense-tokens.ts maps each category to a slot. icon = glyph colour, tint = tile background. */
  categories: [
    { icon: '#ff5cbb', tint: '—' }, // 1: Food & dining
    { icon: '#a8c45a', tint: '—' }, // 2: Groceries
    { icon: '#33bdff', tint: '—' }, // 3: Transport
    { icon: '#8fa3bf', tint: '—' }, // 4: Bills
    { icon: '#b86cf0', tint: '—' }, // 5: Shopping
    { icon: '#ef8496', tint: '—' }, // 6: Health
    { icon: '#ffd633', tint: '—' }, // 7: Entertainment
    { icon: '#ccced0', tint: '—' }, // 8: Rent & home
    { icon: '#ff8ad0', tint: '—' }, // 9: Gifts
    { icon: '#33d675', tint: '—' }, // 10: Learning
  ],
  /** Font family names as registered by @expo-google-fonts (useFonts). Load these before first render. */
  fonts: {
    display: { 500: 'SpaceGrotesk_500Medium', 600: 'SpaceGrotesk_600SemiBold' },
    body: { 300: 'Inter_300Light', 400: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold', 700: 'Inter_700Bold' },
    mono: 'monospace',
    bodyWeight: 300,
  },
  typography: {
    displayAmount: { fontFamily: 'SpaceGrotesk_500Medium', fontSize: 38, lineHeight: 48, letterSpacing: -0.76 }, // Space Grotesk 38 / 500 / −0.76px
    headingXl: { fontFamily: 'SpaceGrotesk_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.32 }, // Space Grotesk 32 / 500
    headingL: { fontFamily: 'SpaceGrotesk_500Medium', fontSize: 24, lineHeight: 30, letterSpacing: -0.24 }, // Space Grotesk 24 / 500 / −0.24px
    headingM: { fontFamily: 'SpaceGrotesk_500Medium', fontSize: 20, lineHeight: 25, letterSpacing: 0 }, // Space Grotesk 20 / 500
    title: { fontFamily: 'Inter_500Medium', fontSize: 16, lineHeight: 20, letterSpacing: -0.16 }, // Inter 16 / 500
    body: { fontFamily: 'Inter_300Light', fontSize: 16, lineHeight: 25, letterSpacing: -0.16 }, // Inter 300 16 / 1.4
    bodyStrong: { fontFamily: 'Inter_500Medium', fontSize: 14, lineHeight: 18, letterSpacing: -0.14 }, // Inter 14 / 500
    caption: { fontFamily: 'Inter_300Light', fontSize: 13, lineHeight: 16, letterSpacing: 0 }, // Inter 300 13
    meta: { fontFamily: 'Inter_300Light', fontSize: 12, lineHeight: 15, letterSpacing: 0 }, // Inter 12 / 1.2
    label: { fontFamily: 'Inter_600SemiBold', fontSize: 12, lineHeight: 15, letterSpacing: 0.48, textTransform: 'uppercase' as const }, // Inter 600 12 / +0.04em caps
    mono: { fontFamily: 'monospace', fontSize: 12, lineHeight: 19, letterSpacing: 0 }, // ui-monospace 12 / 1.55
  },
  spacing: { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 48 },
  radius: { sm: 8, md: 12, lg: 24, xl: 40, button: 16, chip: 20, tile: 12, fab: 16 },
  /** RN 0.76+ (New Architecture) supports CSS-style boxShadow, including inset. On older RN, use the border only. */
  elevation: {
    card: { boxShadow: 'inset 4px 4px 8px rgba(255,255,255,.08),inset 4px 4px 16px -4px rgba(255,255,255,.16),inset -4px -4px 16px -4px rgba(0,0,0,.2),0 0 0 1px rgba(17,38,59,.6)' },
    pressed: { boxShadow: 'inset -4px -4px 16px -4px rgba(0,0,0,.2)' },
    selected: { boxShadow: 'inset 0 0 12px rgba(28,108,255,.08),inset 0 -4px 8px rgba(0,0,0,.32),0 0 0 1px #0b3a96' },
    fab: { boxShadow: 'none' },
  },
  hitSlop: { minTouchSize: 44 },
};

export const light = {
  name: 'Light',
  mode: 'light' as 'light' | 'dark',
  colors: {
    bgCanvas: '#ebe3d3', // behind the app / outermost ground
    bgScreen: '#f6f1e7', // app screen background
    surface1: '#fffdf8', // cards, strips, tiles on the screen
    surface2: '#ffffff', // raised: sheets, swipe cards
    surfaceInset: '#efe8da', // wells: raw SMS text, drop zones
    surfaceSelected: '#dcebe8', // selected chips, icon tiles, info banners
    lineSubtle: '#d9d1c3', // row dividers (screen, cards and sheets)
    lineDefault: '#cac0b0', // card edges, field borders
    lineStrong: '#a99d88', // unselected chip borders, radio rings
    textPrimary: '#14211f', // amounts, titles, body
    textSecondary: '#2e3d3b', // values in lists
    textMuted: '#4c5856', // supporting copy
    textSubtle: '#57605e', // meta, labels (≥4.5:1)
    iconSubtle: '#857f73', // chevrons, decorative icons only (≥3:1) — never body text
    brand: '#234e4b', // brand colour
    brandHover: '#1b3f3c',
    brandPressed: '#143230',
    brandLink: '#1f5f59', // links, accent icons, ghost buttons
    brandOnSelected: '#163a37', // text on surface.selected
    brandSoft: '#eaf3f1',
    brandEdge: '#7fa9a3', // selected borders
    brandHoverBg: '#e6f0ee', // ghost hover/pressed fill
    actionPrimaryBg: '#234e4b', // THE filled primary button / FAB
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
    actionDangerBg: '#b42318', // solid destructive button (Delete, Reset, Undo import); white text ≥4.5:1
    actionDangerFg: '#ffffff',
    sliderTrack: '#958a78', // empty part of a slider (≥3:1 on bg, surface1, surface2)
    statePressedBg: '#cbd8d6', // pressed fill of icon buttons and rows (plus ripple)
    skeleton: '#e0d9cc', // loading placeholder blocks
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
    gaugeTrack: '#e7dfd0', // empty arc of the budget gauge and thin progress bars
    gaugeStart: '#234e4b',
    gaugeMid: '#3f7a73',
    gaugeEnd: '#7fb5ac',
    overlayScrim: 'rgba(20,33,31,.42)', // behind every bottom sheet
  },
  /** Category palette, by slot. expense-tokens.ts maps each category to a slot. icon = glyph colour, tint = tile background. */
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
  /** Font family names as registered by @expo-google-fonts (useFonts). Load these before first render. */
  fonts: {
    display: { 500: 'Fraunces_500Medium', 600: 'Fraunces_600SemiBold' },
    body: { 300: 'Inter_300Light', 400: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold', 700: 'Inter_700Bold' },
    mono: 'monospace',
    bodyWeight: 400,
  },
  typography: {
    displayAmount: { fontFamily: 'Fraunces_500Medium', fontSize: 44, lineHeight: 55, letterSpacing: -0.88 }, // Fraunces 44 / 500 / −0.02em
    headingXl: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.48 }, // Fraunces 32 / 500
    headingL: { fontFamily: 'Fraunces_500Medium', fontSize: 24, lineHeight: 30, letterSpacing: -0.24 }, // Fraunces 24 / 500
    headingM: { fontFamily: 'Fraunces_600SemiBold', fontSize: 20, lineHeight: 25, letterSpacing: 0 }, // Fraunces 20 / 600
    title: { fontFamily: 'Inter_600SemiBold', fontSize: 16, lineHeight: 20, letterSpacing: 0 }, // Inter 16 / 600
    body: { fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 23, letterSpacing: 0 }, // Inter 15 / 400 / 1.55
    bodyStrong: { fontFamily: 'Inter_500Medium', fontSize: 14, lineHeight: 18, letterSpacing: 0 }, // Inter 14 / 500
    caption: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 16, letterSpacing: 0 }, // Inter 13 / 400
    meta: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 15, letterSpacing: 0 }, // Inter 12 / 400
    label: { fontFamily: 'Inter_600SemiBold', fontSize: 11.5, lineHeight: 14, letterSpacing: 0.92, textTransform: 'uppercase' as const }, // Inter 11.5 / 600 / +0.08em caps
    mono: { fontFamily: 'monospace', fontSize: 12, lineHeight: 19, letterSpacing: 0 }, // ui-monospace 12 / 1.55
  },
  spacing: { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 40 },
  radius: { sm: 6, md: 10, lg: 16, xl: 24, button: 12, chip: 999, tile: 12, fab: 18 },
  /** RN 0.76+ (New Architecture) supports CSS-style boxShadow, including inset. On older RN, use the border only. */
  elevation: {
    card: { boxShadow: '0 1px 2px rgba(35,78,75,.06),0 0 0 1px #ddd3c1' },
    pressed: { boxShadow: 'inset 0 1px 2px rgba(35,78,75,.12)' },
    selected: { boxShadow: '0 0 0 2px #7fa9a3' },
    fab: { boxShadow: '0 8px 20px rgba(35,78,75,.25)' },
  },
  hitSlop: { minTouchSize: 44 },
};

/** All three themes share this exact shape (checked below). */
export type AppTheme = typeof light;
const _sameShape: AppTheme[] = [extraDark, dark, light]; void _sameShape;
export const themes = { light, dark, extraDark } as const;
export type ThemeName = keyof typeof themes;
