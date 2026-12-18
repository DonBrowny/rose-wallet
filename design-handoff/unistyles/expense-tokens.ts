/**
 * Product tokens for Rose Wallet — things about expenses, not about the theme.
 * No colours are defined here: everything points at a theme slot, so all three themes work.
 * Icon names are Phosphor (phosphor-react-native).
 */
import type { AppTheme } from './theme';

export const CATEGORIES = {
  food: { label: 'Food & dining', icon: 'ForkKnife', slot: 0 },
  grocery: { label: 'Groceries', icon: 'ShoppingCart', slot: 1 },
  travel: { label: 'Transport', icon: 'CarProfile', slot: 2 },
  bills: { label: 'Bills', icon: 'Receipt', slot: 3 },
  shop: { label: 'Shopping', icon: 'ShoppingBag', slot: 4 },
  health: { label: 'Health', icon: 'Heartbeat', slot: 5 },
  fun: { label: 'Entertainment', icon: 'FilmSlate', slot: 6 },
  home: { label: 'Rent & home', icon: 'HouseLine', slot: 7 },
  gift: { label: 'Gifts', icon: 'Gift', slot: 8 },
  edu: { label: 'Learning', icon: 'BookOpen', slot: 9 },
} as const;
export type CategoryKey = keyof typeof CATEGORIES;

/** Colours for a category in the active theme. */
export const categoryColors = (theme: AppTheme, key: CategoryKey) => theme.categories[CATEGORIES[key].slot];

/** Where an expense came from — shown on every row; part of the offline promise. */
export const SOURCES = {
  sms: { label: 'Read from SMS', icon: 'ChatTeardropText' },
  manual: { label: 'Typed manually', icon: 'PencilSimple' },
  bank: { label: 'Bank statement', icon: 'Bank' },
} as const;
export type SourceKey = keyof typeof SOURCES;

/** The home meter (half-circle arc). Gradient colours come from theme.colors.gauge*. */
export const GAUGE = {
  radius: 126,
  strokeWidth: 13,
  tickOpacity: 0.75,
  tickInset: 15,
} as const;

/**
 * Pace has FIVE states. Colour meaning is fixed across themes:
 *   under → positive · on / fresh → neutral · ahead (over pace) → warning · over (budget gone) → danger
 */
export type PaceState = 'under' | 'on' | 'fresh' | 'ahead' | 'over';

/** ±band as a fraction of budget inside which the month counts as on pace. */
export const PACE_BAND = 0.02;

export const PACE_ICON: Record<PaceState, string> = {
  under: 'TrendDown', on: 'Check', fresh: 'SunHorizon', ahead: 'TrendUp', over: 'WarningCircle',
};

/** Pill colours for a pace state in the active theme. */
export const paceColors = (t: AppTheme, s: PaceState) => {
  const c = t.colors;
  switch (s) {
    case 'under': return { fg: c.positiveText, icon: c.positiveText, border: c.positiveEdge, bg: c.positiveFill, weight: '500' as const };
    case 'ahead': return { fg: c.warningText, icon: c.warningIcon, border: c.warningEdge, bg: c.warningFill, weight: '500' as const };
    case 'over': return { fg: c.dangerText, icon: c.dangerIcon, border: c.dangerEdge, bg: c.dangerFill, weight: '500' as const };
    default: return { fg: c.textMuted, icon: c.textSubtle, border: c.lineDefault, bg: 'transparent', weight: '400' as const };
  }
};

/** Arc gradient end colour: tip turns warning past the pace tick, danger once the budget is gone. */
export const gaugeEnd = (t: AppTheme, s: PaceState) =>
  s === 'over' ? t.colors.danger : s === 'ahead' ? t.colors.warning : t.colors.gaugeEnd;

export const budget = {
  /** ₹38,420 */
  inr: (n: number) => '₹' + Math.round(n).toLocaleString('en-IN'),
  /** Fraction of the budget already spent, clamped to the arc. */
  spentFraction: (spent: number, budgetTotal: number) => Math.max(0, Math.min(1, spent / budgetTotal)),
  /** Where the "you should be here" tick sits. */
  paceFraction: (day: number, daysInMonth: number) => day / daysInMonth,
  /** What the month can still afford per remaining day. */
  safePerDay: (budgetTotal: number, spent: number, daysLeft: number) => Math.max(0, budgetTotal - spent) / Math.max(1, daysLeft),
  /** `over` wins once the budget is gone; `fresh` in the first three days — too early for a verdict. */
  paceState: (spent: number, budgetTotal: number, day: number, daysInMonth: number): PaceState => {
    if (spent > budgetTotal) return 'over';
    if (day <= 3) return 'fresh';
    const delta = spent - (budgetTotal * day) / daysInMonth;
    const band = budgetTotal * PACE_BAND;
    if (delta > band) return 'ahead';
    if (delta < -band) return 'under';
    return 'on';
  },
  /** Hide the tick label near the arc ends so it can't clip. */
  tickLabelVisible: (paceFraction: number) => paceFraction >= 0.1 && paceFraction <= 0.9,
};
