import type { LucideIcon } from 'lucide-react-native'
import {
  Apple,
  Bath,
  BookOpen,
  Car,
  Carrot,
  Clapperboard,
  Gift,
  HeartPulse,
  House,
  ReceiptIndianRupee,
  ShoppingBag,
  ShoppingCart,
  Utensils,
  Zap,
} from 'lucide-react-native'

/**
 * The icons a category can have, by the key stored in categories.icon. The keys belong to the app,
 * not to Lucide: a stored key never changes, so if Lucide renames an icon, only the value here
 * changes. Add keys; never rename or remove one.
 */
export const CATEGORY_ICONS = {
  utensils: Utensils,
  'shopping-cart': ShoppingCart,
  car: Car,
  receipt: ReceiptIndianRupee,
  'shopping-bag': ShoppingBag,
  'heart-pulse': HeartPulse,
  clapperboard: Clapperboard,
  house: House,
  gift: Gift,
  'book-open': BookOpen,
  carrot: Carrot,
  apple: Apple,
  zap: Zap,
  bath: Bath,
} as const satisfies Record<string, LucideIcon>

export type CategoryIconKey = keyof typeof CATEGORY_ICONS

export function isCategoryIconKey(value: string | null | undefined): value is CategoryIconKey {
  return value != null && Object.hasOwn(CATEGORY_ICONS, value)
}
