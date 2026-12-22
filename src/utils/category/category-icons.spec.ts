import * as Lucide from 'lucide-react-native'
import {
  Baby,
  Bike,
  Bone,
  Coffee,
  Droplet,
  Dumbbell,
  Fuel,
  Gamepad2,
  GraduationCap,
  Music,
  PawPrint,
  Pizza,
  Plane,
  Scissors,
  Shirt,
  Smartphone,
  Sparkles,
  Wifi,
  Wrench,
  type LucideIcon,
} from 'lucide-react-native'
import {
  CATEGORY_ICON_LABELS,
  CATEGORY_ICONS,
  iconChoices,
  isCategoryIconKey,
  PICKER_ICONS,
  type CategoryIconKey,
} from './category-icons'

// The custom-icon picker of 73-Category-edit, by the design's names, with the key and the Lucide icon each
// one is (design-request/DESIGN-TODO.md item 14).
const PICKER: [design: string, key: CategoryIconKey, lucide: LucideIcon][] = [
  ['drop', 'droplet', Droplet],
  ['airplane', 'plane', Plane],
  ['barbell', 'dumbbell', Dumbbell],
  ['bicycle', 'bike', Bike],
  ['game controller', 'gamepad', Gamepad2],
  ['gas pump', 'fuel', Fuel],
  ['music notes', 'music', Music],
  ['phone', 'smartphone', Smartphone],
  ['sparkle', 'sparkles', Sparkles],
  ['t shirt', 'shirt', Shirt],
  ['wifi high', 'wifi', Wifi],
  ['baby', 'baby', Baby],
  ['bone', 'bone', Bone],
  ['coffee', 'coffee', Coffee],
  ['graduation cap', 'graduation-cap', GraduationCap],
  ['paw print', 'paw-print', PawPrint],
  ['pizza', 'pizza', Pizza],
  ['scissors', 'scissors', Scissors],
  ['wrench', 'wrench', Wrench],
]

describe('CATEGORY_ICONS', () => {
  it.each(Object.entries(CATEGORY_ICONS))('resolves %s to a Lucide icon', (key, icon) => {
    expect(isCategoryIconKey(key)).toBe(true)
    expect(icon).toBeTruthy()
    expect(Object.values(Lucide)).toContain(icon)
  })

  it.each(PICKER)('has the picker icon "%s" as %s', (_, key, lucide) => {
    expect(CATEGORY_ICONS[key]).toBe(lucide)
  })

  it('uses kebab-case keys', () => {
    for (const key of Object.keys(CATEGORY_ICONS)) {
      expect(key).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    }
  })

  it('knows no other key', () => {
    expect(isCategoryIconKey('drop')).toBe(false)
    expect(isCategoryIconKey(null)).toBe(false)
    expect(isCategoryIconKey('toString')).toBe(false)
  })
})

describe('PICKER_ICONS', () => {
  it('offers the nineteen icons 73-Category-edit draws after the letter, in its order', () => {
    expect(PICKER_ICONS.map((key) => PICKER.find(([, pickerKey]) => pickerKey === key)?.[0])).toEqual([
      'paw print',
      'bone',
      'drop',
      'coffee',
      'pizza',
      'airplane',
      'bicycle',
      'gas pump',
      'baby',
      'barbell',
      'graduation cap',
      'phone',
      'wifi high',
      'scissors',
      'sparkle',
      't shirt',
      'wrench',
      'game controller',
      'music notes',
    ])
  })

  it('names every icon for TalkBack', () => {
    for (const key of Object.keys(CATEGORY_ICONS) as CategoryIconKey[]) expect(CATEGORY_ICON_LABELS[key]).toBeTruthy()
  })
})

describe('iconChoices', () => {
  it('puts a category’s own icon first when the picker has none like it', () => {
    expect(iconChoices('utensils')).toEqual(['utensils', ...PICKER_ICONS])
  })

  it('offers the picker as it is for a letter, a picker icon or a key the app does not know', () => {
    expect(iconChoices(null)).toEqual(PICKER_ICONS)
    expect(iconChoices('pizza')).toEqual(PICKER_ICONS)
    expect(iconChoices('rocket')).toEqual(PICKER_ICONS)
  })
})
