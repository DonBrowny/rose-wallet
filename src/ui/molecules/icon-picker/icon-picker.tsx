import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { Icon } from '@/ui/atoms/icon/icon'
import { rowsOf } from '@/utils/array/rows-of'
import { CATEGORY_ICON_LABELS, CATEGORY_ICONS, type CategoryIconKey } from '@/utils/category/category-icons'
import type { CategoryLetterLook } from '@/utils/category/category-look'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { ICON_PICKER_COLUMNS, ICON_PICKER_ICON_SIZE, styles } from './icon-picker.styles'

export interface IconPickerProps {
  /** The category's letter on its colour: the first choice, which keeps the letter. */
  letter: CategoryLetterLook
  /** The icons to offer, in order (iconChoices). */
  icons: readonly CategoryIconKey[]
  /** The chosen icon; null for the letter. */
  value: CategoryIconKey | null
  onChange: (icon: CategoryIconKey | null) => void
  /** Draws this choice pressed without a touch: for the gallery. */
  showPressed?: CategoryIconKey | 'letter'
  /** Each choice gets `${testID}-letter` or `${testID}-${icon}`. */
  testID?: string
}

interface Choice {
  key: CategoryIconKey | 'letter'
  label: string
  glyph: ReactNode
}

/** The icon of a category, on Edit category (73): its letter first, then a grid of icons. */
export function IconPicker({ letter, icons, value, onChange, showPressed, testID }: IconPickerProps) {
  const choices: Choice[] = [
    {
      key: 'letter',
      label: 'Letter',
      glyph: (
        <CategoryTile
          look={letter}
          size={26}
          style={styles.letter}
        />
      ),
    },
    ...icons.map((key) => ({
      key,
      label: CATEGORY_ICON_LABELS[key],
      glyph: (
        <Icon
          icon={CATEGORY_ICONS[key]}
          size={ICON_PICKER_ICON_SIZE}
          color='textSecondary'
        />
      ),
    })),
  ]

  return (
    <View
      accessibilityRole='radiogroup'
      accessibilityLabel='Icon'
      style={styles.grid}
    >
      {rowsOf(choices, ICON_PICKER_COLUMNS).map((row) => (
        <View
          key={row[0].key}
          style={styles.row}
        >
          {/* Equal cells, the last row's empty ones included, so every row keeps the columns' width. */}
          {Array.from({ length: ICON_PICKER_COLUMNS }, (_, index) => {
            const choice = row[index]
            if (!choice) {
              return (
                <View
                  key={`empty-${index}`}
                  style={styles.empty}
                />
              )
            }
            const selected = (value ?? 'letter') === choice.key
            return (
              <Pressable
                key={choice.key}
                testID={testID ? `${testID}-${choice.key}` : undefined}
                accessibilityRole='radio'
                accessibilityLabel={choice.label}
                accessibilityState={{ checked: selected }}
                onPress={() => onChange(choice.key === 'letter' ? null : choice.key)}
                style={({ pressed }) => styles.cell(selected, pressed || showPressed === choice.key)}
              >
                {choice.glyph}
              </Pressable>
            )
          })}
        </View>
      ))}
    </View>
  )
}
