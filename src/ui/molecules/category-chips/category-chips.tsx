import { Chip } from '@/ui/atoms/chip/chip'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import type { CategoryLook } from '@/utils/category/category-look'
import { View } from 'react-native'
import { styles } from './category-chips.styles'

export interface CategoryChipsProps {
  /** In the order shown. */
  categories: { id: number; name: string; look: CategoryLook }[]
  selectedId: number | null
  onSelect: (id: number) => void
  /** Each chip gets `${testID}-${id}`. */
  testID?: string
}

/** A few categories to pick one from (11-Manual-entry). */
export function CategoryChips({ categories, selectedId, onSelect, testID = 'category' }: CategoryChipsProps) {
  return (
    <View style={styles.container}>
      <SectionLabel title='Category' />
      <View style={styles.chips}>
        {categories.map(({ id, name, look }) => (
          <Chip
            key={id}
            testID={`${testID}-${id}`}
            label={name}
            icon={look.kind === 'letter' ? undefined : look.icon}
            letter={look.kind === 'letter' ? look : undefined}
            selected={id === selectedId}
            onPress={() => onSelect(id)}
          />
        ))}
      </View>
    </View>
  )
}
