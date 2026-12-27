import { useTapPause } from '@/hooks/use-tap-pause'
import type { MerchantAnswer, MerchantLikeness, MoreSpendsOffer, ReviewSpend } from '@/types/review-spend'
import { CategoryChips, type CategoryChipsProps } from '@/ui/molecules/category-chips/category-chips'
import { FooterActionBar } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import { MerchantQuestion } from '@/ui/molecules/merchant-question/merchant-question'
import { MoreSpendsCard, moreSpendsActions } from '@/ui/molecules/more-spends-card/more-spends-card'
import { ReviewCard } from '@/ui/molecules/review-card/review-card'
import { styles as cardStyles } from '@/ui/molecules/review-card/review-card.styles'
import { SwipeCard, type SwipeCardHandle } from '@/ui/molecules/swipe-card/swipe-card'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import type { Ref, RefObject } from 'react'
import { View } from 'react-native'
import { DECK_SIZE, styles } from './review-deck.styles'

export interface ReviewDeckProps {
  /** The top card, for ReviewDeckActions to send off. */
  ref?: Ref<SwipeCardHandle>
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
  /** Asked before the card of a spend leaves to be added. When it resolves to false, the card stays. */
  canAdd?: (spend: ReviewSpend) => Promise<boolean>
  /** Each resolves to whether it was done: if not, the card comes back. */
  onAdd: (spend: ReviewSpend) => Promise<boolean>
  onSkip: (spend: ReviewSpend) => Promise<boolean>
  /** What can be added together, after an Add that made Rose sure about more, the newest first. Before the spends. */
  offers?: MoreSpendsOffer[]
}

export interface ReviewDeckActionsProps extends Pick<ReviewDeckProps, 'offers'> {
  card: RefObject<SwipeCardHandle | null>
  /** The sheet that asks about a duplicate is open over the buttons. */
  isAsking?: boolean
  onAddMore: (offer: MoreSpendsOffer) => void
  onOneByOne: (offer: MoreSpendsOffer) => void
}

/**
 * The queue as a stack of cards (13): swipe the top one, or use Skip and Add (ReviewDeckActions), which do the same.
 * An offer to add several is a card of its own on top. It can't be swiped: a swipe that was meant for a spend would
 * add them all. What is behind it are empty frames: it is lower than most cards, and a strip of theirs would show
 * half a line.
 */
export function ReviewDeck({
  ref,
  spends,
  now,
  categories,
  onSelectCategory,
  merchantLikeness,
  onAnswerMerchant,
  onCreateCategory,
  startChips,
  canAdd,
  onAdd,
  onSkip,
  offers = [],
}: ReviewDeckProps) {
  const [offer] = offers
  const [top] = spends
  const behind = offer ? spends.slice(0, DECK_SIZE - 1) : spends.slice(1, DECK_SIZE)
  const likeness = offer ? null : merchantLikeness?.(top)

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
              {offer ? (
                <View style={cardStyles.card} />
              ) : (
                <ReviewCard
                  spend={spend}
                  now={now}
                />
              )}
            </View>
          ))
          .reverse()}
        {offer ? (
          <MoreSpendsCard
            testID='review-more'
            offer={offer}
            now={now}
          />
        ) : (
          <SwipeCard
            key={top.id}
            ref={ref}
            testID='review-card'
            canLeave={async (kind) => kind === 'skip' || !canAdd || canAdd(top)}
            onLeave={(kind) => (kind === 'add' ? onAdd(top) : onSkip(top))}
          >
            <ReviewCard
              testID='review-top'
              spend={top}
              now={now}
            />
          </SwipeCard>
        )}
      </View>
      {likeness ? (
        <MerchantQuestion
          testID='review-merchant'
          {...likeness}
          onAnswer={(answer) => onAnswerMerchant(top, answer)}
        />
      ) : null}
      {/* Keyed by the card: a name half typed, or the line about a new category, belongs to that card. */}
      {offer ? null : (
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
      )}
    </View>
  )
}

/**
 * Skip and Add for the top card, or the two answers to the offer on top. They are pinned to the foot of the screen,
 * under the scrolling deck: a long message, a banner or large text never moves them out of reach.
 */
export function ReviewDeckActions({
  card,
  offers = [],
  isAsking = false,
  onAddMore,
  onOneByOne,
}: ReviewDeckActionsProps) {
  const [offer] = offers
  const isSettled = useTapPause(isAsking ? 'question' : offer ? `offer-${offer.id}` : 'spend')

  return (
    <FooterActionBar
      testID='review-actions'
      {...(offer
        ? moreSpendsActions(
            offer,
            () => isSettled() && onOneByOne(offer),
            () => isSettled() && onAddMore(offer)
          )
        : {
            secondary: {
              testID: 'review-skip',
              label: 'Skip',
              onPress: () => isSettled() && card.current?.leave('skip'),
            },
            primary: { testID: 'review-add', label: 'Add', onPress: () => isSettled() && card.current?.leave('add') },
          })}
    />
  )
}
