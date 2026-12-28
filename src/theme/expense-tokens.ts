// Product tokens: things about expenses, not about the theme. Taken from
// design-handoff/unistyles/expense-tokens.ts, with every icon mapped to its Lucide equivalent.
//
// This file holds no colour value. Every colour comes from a theme slot, so all three themes work.
// The colour helpers take the theme as their first argument, so they are called inside a stylesheet
// and a component never needs useUnistyles() for them:
//
//   const styles = StyleSheet.create((theme) => ({
//     pill: (state: PaceState) => {
//       const pace = paceColors(theme, state)
//       return { backgroundColor: pace.fill, borderColor: pace.border, color: pace.text }
//     },
//     tile: (key: CategoryKey) => ({ backgroundColor: categoryColors(theme, key).tint }),
//   }))
//
// An icon takes its colour as a prop, not a style. Wrap the icon component with withUnistyles once,
// at module scope, and pass the colour through uniProps:
//
//   const UniUtensils = withUnistyles(Utensils)
//   <UniUtensils uniProps={(theme) => ({ color: categoryColors(theme, 'food').icon })} />
//
// Both repaint on a theme change without re-rendering the component.
import type { TransactionSource } from '@/db/schema'
import type { LucideIcon } from 'lucide-react-native'
import {
  BookOpen,
  Car,
  Check,
  CircleAlert,
  Clapperboard,
  Gift,
  HeartPulse,
  House,
  Image as ImageIcon,
  Landmark,
  MessageSquareText,
  Pencil,
  ReceiptIndianRupee,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Utensils,
} from 'lucide-react-native'
import type { AppTheme } from './light'
import type { PaceState } from './pace'

export interface CategoryToken {
  label: string
  icon: LucideIcon
  /** Index into theme.categories. */
  slot: number
}

/** The ten default categories. Each has its own colour slot. */
export const CATEGORIES = {
  food: { label: 'Food & dining', icon: Utensils, slot: 0 },
  grocery: { label: 'Groceries', icon: ShoppingCart, slot: 1 },
  travel: { label: 'Transport', icon: Car, slot: 2 },
  bills: { label: 'Bills', icon: ReceiptIndianRupee, slot: 3 },
  shop: { label: 'Shopping', icon: ShoppingBag, slot: 4 },
  health: { label: 'Health', icon: HeartPulse, slot: 5 },
  fun: { label: 'Entertainment', icon: Clapperboard, slot: 6 },
  home: { label: 'Rent & home', icon: House, slot: 7 },
  gift: { label: 'Gifts', icon: Gift, slot: 8 },
  edu: { label: 'Learning', icon: BookOpen, slot: 9 },
} as const satisfies Record<string, CategoryToken>

export type CategoryKey = keyof typeof CATEGORIES

export interface CategoryColors {
  /** The glyph. */
  icon: string
  /** The tile behind the glyph. */
  tint: string
}

/** A category's colours in the given theme. */
export function categoryColors(theme: AppTheme, key: CategoryKey): CategoryColors {
  return slotColors(theme, CATEGORIES[key].slot)
}

/**
 * The colours of a colour slot, for a category known only by its slot (a category the user made).
 * A slot past the last one wraps round to the first.
 */
export function slotColors(theme: AppTheme, slot: number): CategoryColors {
  const count = theme.categories.length
  return theme.categories[((Math.trunc(slot) % count) + count) % count]
}

export interface SourceToken {
  label: string
  icon: LucideIcon
}

/** The sources the design draws. Keys are the values of transactions.source. */
export type SourceKey = Extract<TransactionSource, 'sms' | 'manual' | 'statement' | 'screenshot'>

/** Where an expense came from. Shown on every row: it is part of the offline promise. */
export const SOURCES = {
  sms: { label: 'Read from SMS', icon: MessageSquareText },
  manual: { label: 'Typed in', icon: Pencil },
  statement: { label: 'Read from statement', icon: Landmark },
  // The icon of the sheet and the card that show the screenshot.
  screenshot: { label: 'Read from screenshot', icon: ImageIcon },
} as const satisfies Record<SourceKey, SourceToken>

/** The home meter, a half-circle arc. The gradient colours are theme.colors.gauge*. */
export const GAUGE = {
  radius: 126,
  strokeWidth: 13,
  tickOpacity: 0.75,
  tickInset: 15,
} as const

/** The icon in the pace pill. */
export const PACE_ICON: Record<PaceState, LucideIcon> = {
  // The sparkle of 23-Home-empty (the hero-state board draws a sunrise; the user chose the screen).
  fresh: Sparkles,
  under: TrendingDown,
  on: Check,
  ahead: TrendingUp,
  over: CircleAlert,
}

export interface PaceColors {
  text: string
  icon: string
  border: string
  /** undefined for the on pill, which has no fill: it sits on whatever is behind it. */
  fill: string | undefined
  /** Text weight, as in the type scale: 500, or the theme's body weight. */
  weight: 500 | 'body'
}

/** The pace pill's colours in the given theme. Every pill but on has a fill. */
export function paceColors(theme: AppTheme, state: PaceState): PaceColors {
  const colors = theme.colors

  switch (state) {
    case 'under':
      return {
        text: colors.positiveText,
        icon: colors.positiveText,
        border: colors.positiveEdge,
        fill: colors.positiveFill,
        weight: 500,
      }
    case 'ahead':
      return {
        text: colors.warningText,
        icon: colors.warningIcon,
        border: colors.warningEdge,
        fill: colors.warningFill,
        weight: 500,
      }
    case 'over':
      return {
        text: colors.dangerText,
        icon: colors.dangerIcon,
        border: colors.dangerEdge,
        fill: colors.dangerFill,
        weight: 500,
      }
    // 23-Home-empty (user decision, 2026-12-18): a surface1 fill, and the text and the sparkle in
    // textMuted at 500. The hero-state board draws it like on.
    case 'fresh':
      return {
        text: colors.textMuted,
        icon: colors.textMuted,
        border: colors.lineDefault,
        fill: colors.surface1,
        weight: 500,
      }
    // 21-Hero-states: no fill, textMuted at the body weight, the check in iconSubtle. (The Atoms board
    // and the handoff's expense-tokens draw the check in textSubtle; the screen wins.)
    case 'on':
      return {
        text: colors.textMuted,
        icon: colors.iconSubtle,
        border: colors.lineDefault,
        fill: undefined,
        weight: 'body',
      }
  }
}

/** The colour at the tip of the arc: warning once past the pace tick, danger once the budget is gone. */
export function gaugeEndColor(theme: AppTheme, state: PaceState): string {
  if (state === 'over') return theme.colors.danger
  if (state === 'ahead') return theme.colors.warning
  return theme.colors.gaugeEnd
}
