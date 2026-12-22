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

/** What TalkBack reads for each icon: the design's names in 73-Category-edit, and plain words for the others. */
export const CATEGORY_ICON_LABELS: Record<CategoryIconKey, string> = {
  utensils: 'Fork and knife',
  'shopping-cart': 'Shopping cart',
  car: 'Car',
  receipt: 'Receipt',
  'shopping-bag': 'Shopping bag',
  'heart-pulse': 'Heart',
  clapperboard: 'Clapperboard',
  house: 'House',
  gift: 'Gift',
  'book-open': 'Book',
  carrot: 'Carrot',
  apple: 'Apple',
  zap: 'Lightning',
  bath: 'Bath',
  droplet: 'Drop',
  plane: 'Airplane',
  dumbbell: 'Barbell',
  bike: 'Bicycle',
  gamepad: 'Game controller',
  fuel: 'Gas pump',
  music: 'Music notes',
  smartphone: 'Phone',
  sparkles: 'Sparkle',
  shirt: 'T-shirt',
  wifi: 'Wi-Fi',
  baby: 'Baby',
  bone: 'Bone',
  coffee: 'Coffee',
  'graduation-cap': 'Graduation cap',
  'paw-print': 'Paw print',
  pizza: 'Pizza',
  scissors: 'Scissors',
  wrench: 'Wrench',
}

/** The icons Edit category offers (73), in the order it draws them, after the letter. */
export const PICKER_ICONS: readonly CategoryIconKey[] = [
  'paw-print',
  'bone',
  'droplet',
  'coffee',
  'pizza',
  'plane',
  'bike',
  'fuel',
  'baby',
  'dumbbell',
  'graduation-cap',
  'smartphone',
  'wifi',
  'scissors',
  'sparkles',
  'shirt',
  'wrench',
  'gamepad',
  'music',
]

/**
 * The icons to offer a category: the picker's, with its own icon first when the picker has none like it (a built-in
 * category's fork and knife), so choosing another never loses it.
 */
export function iconChoices(own: string | null): CategoryIconKey[] {
  if (!isCategoryIconKey(own) || PICKER_ICONS.includes(own)) return [...PICKER_ICONS]
  return [own, ...PICKER_ICONS]
}
