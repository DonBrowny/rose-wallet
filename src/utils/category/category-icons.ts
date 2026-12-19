import type { LucideIcon } from 'lucide-react-native'
import {
  Apple,
  Baby,
  Bath,
  Bike,
  Bone,
  BookOpen,
  Car,
  Carrot,
  Clapperboard,
  Coffee,
  Droplet,
  Dumbbell,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Music,
  PawPrint,
  Pizza,
  Plane,
  ReceiptIndianRupee,
  Scissors,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Utensils,
  Wifi,
  Wrench,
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
  // The icons of the custom-icon picker (73-Category-edit). The design names them in another icon set;
  // design-request/DESIGN-TODO.md item 14 maps each to Lucide, in the comment where the names differ.
  droplet: Droplet, // drop
  plane: Plane, // airplane
  dumbbell: Dumbbell, // barbell
  bike: Bike, // bicycle
  gamepad: Gamepad2, // game controller
  fuel: Fuel, // gas pump
  music: Music, // music notes
  smartphone: Smartphone, // phone
  sparkles: Sparkles, // sparkle
  shirt: Shirt, // t shirt
  wifi: Wifi, // wifi high
  baby: Baby,
  bone: Bone,
  coffee: Coffee,
  'graduation-cap': GraduationCap,
  'paw-print': PawPrint,
  pizza: Pizza,
  scissors: Scissors,
  wrench: Wrench,
} as const satisfies Record<string, LucideIcon>

export type CategoryIconKey = keyof typeof CATEGORY_ICONS

export function isCategoryIconKey(value: string | null | undefined): value is CategoryIconKey {
  return value != null && Object.hasOwn(CATEGORY_ICONS, value)
}
