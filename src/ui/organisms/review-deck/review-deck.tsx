import type { ReviewSpend } from '@/types/review-spend'
import { ActionPair } from '@/ui/molecules/action-pair/action-pair'
import { CategoryChips } from '@/ui/molecules/category-chips/category-chips'
import { ReviewCard } from '@/ui/molecules/review-card/review-card'
import { SwipeCard, type SwipeCardHandle } from '@/ui/molecules/swipe-card/swipe-card'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { useRef } from 'react'
import { View } from 'react-native'
import { DECK_SIZE, styles } from './review-deck.styles'

export interface ReviewDeckProps {
  /** The queue, the top card first. At least one. */
  spends: ReviewSpend[]
  now: Date
  categories: PickerCategory[]
  onSelectCategory: (spend: ReviewSpend, categoryId: number) => void
  /** Each resolves to whether it was done: if not, the card comes back. */
  onAdd: (spend: ReviewSpend) => Promise<boolean>
  onSkip: (spend: ReviewSpend) => Promise<boolean>
}

/** The queue as a stack of cards (13): swipe the top one, or use Skip and Add, which do the same. */
export function ReviewDeck({ spends, now, categories, onSelectCategory, onAdd, onSkip }: ReviewDeckProps) {
  const card = useRef<SwipeCardHandle>(null)
  const [top, ...behind] = spends.slice(0, DECK_SIZE)

  return (
    <View style={styles.deck}>
      <View testID='review-stack'>
        {behind
          .map((spend, index) => (
            <View
              key={spend.id}
              testID={`review-behind-${index + 1}`}
              pointerEvents='none'
              importantForAccessibility='no-hide-descendants'
              style={styles.behind(index + 1)}
            >
              <ReviewCard
                spend={spend}
                now={now}
              />
            </View>
          ))
          .reverse()}
        <SwipeCard
          key={top.id}
          ref={card}
          testID='review-card'
          onLeave={(kind) => (kind === 'add' ? onAdd(top) : onSkip(top))}
        >
          <ReviewCard
            spend={top}
            now={now}
          />
        </SwipeCard>
      </View>
      <CategoryChips
        testID='review-category'
        size='s'
        categories={categories}
        selectedId={top.category.id}
        onSelect={(categoryId) => onSelectCategory(top, categoryId)}
      />
      <ActionPair
        secondary={{ label: 'Skip', onPress: () => card.current?.leave('skip'), testID: 'review-skip' }}
        primary={{ label: 'Add', onPress: () => card.current?.leave('add'), testID: 'review-add' }}
      />
    </View>
  )
}
