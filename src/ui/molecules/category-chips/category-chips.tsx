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
  /** s is the smaller chip under the review card (13). Defaults to m. */
  size?: 'm' | 's'
  /** Each chip gets `${testID}-${id}`. */
  testID?: string
}

/** A few categories to pick one from (11-Manual-entry, 13-SMS-review). */
export function CategoryChips({
  categories,
  selectedId,
  onSelect,
  size = 'm',
  testID = 'category',
}: CategoryChipsProps) {
  return (
    <View style={styles.container(size)}>
      <SectionLabel title='Category' />
      <View style={styles.chips(size)}>
        {categories.map(({ id, name, look }) => (
          <Chip
            key={id}
            testID={`${testID}-${id}`}
            size={size}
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
