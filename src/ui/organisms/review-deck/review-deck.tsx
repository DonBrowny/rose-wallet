import type { MerchantAnswer, MerchantLikeness, ReviewSpend } from '@/types/review-spend'
import { ActionPair } from '@/ui/molecules/action-pair/action-pair'
import { CategoryChips, type CategoryChipsProps } from '@/ui/molecules/category-chips/category-chips'
import { MerchantQuestion } from '@/ui/molecules/merchant-question/merchant-question'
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
  /** The merchant Rose knows that this spend's looks like, or null. Asked only for the spends on screen. */
  merchantLikeness?: (spend: ReviewSpend) => MerchantLikeness | null
  onAnswerMerchant: (spend: ReviewSpend, answer: MerchantAnswer) => void
  /** Makes a category from "+ New" (66), or gives back the one with that name in other capitals. */
  onCreateCategory?: (name: string) => Promise<PickerCategory>
  /** Opens the chips naming a category (67), just after making one (68), or searching (71): for the gallery. */
  startChips?: Pick<CategoryChipsProps, 'startNaming' | 'startCreated' | 'startFailed' | 'startQuery'>
  /** Each resolves to whether it was done: if not, the card comes back. */
  onAdd: (spend: ReviewSpend) => Promise<boolean>
  onSkip: (spend: ReviewSpend) => Promise<boolean>
}

/** The queue as a stack of cards (13): swipe the top one, or use Skip and Add, which do the same. */
export function ReviewDeck({
  spends,
  now,
  categories,
  onSelectCategory,
  merchantLikeness,
  onAnswerMerchant,
  onCreateCategory,
  startChips,
  onAdd,
  onSkip,
}: ReviewDeckProps) {
  const card = useRef<SwipeCardHandle>(null)
  const [top, ...behind] = spends.slice(0, DECK_SIZE)
  const likeness = merchantLikeness?.(top)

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
      {likeness ? (
        <MerchantQuestion
          testID='review-merchant'
          {...likeness}
          onAnswer={(answer) => onAnswerMerchant(top, answer)}
        />
      ) : null}
      {/* Keyed by the card: a name half typed, or the line about a new category, belongs to that card. */}
      <CategoryChips
        key={top.id}
        testID='review-category'
        size='s'
        categories={categories}
        selectedId={top.category.id}
        onSelect={(categoryId) => onSelectCategory(top, categoryId)}
        onCreateCategory={onCreateCategory}
        {...startChips}
      />
      <ActionPair
        secondary={{ label: 'Skip', onPress: () => card.current?.leave('skip'), testID: 'review-skip' }}
        primary={{ label: 'Add', onPress: () => card.current?.leave('add'), testID: 'review-add' }}
      />
    </View>
  )
}
