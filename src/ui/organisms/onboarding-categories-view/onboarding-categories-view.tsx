import { Button } from '@/ui/atoms/button/button'
import { Chip } from '@/ui/atoms/chip/chip'
import { Text } from '@/ui/atoms/text/text'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { OnboardingPage } from '@/ui/organisms/onboarding-page/onboarding-page'
import type { CategoryLook } from '@/utils/category/category-look'
import { ArrowLeft, RotateCw } from 'lucide-react-native'
import { View } from 'react-native'
import { styles } from './onboarding-categories-view.styles'

/** How many categories the Home strip takes at most. */
export const ONBOARDING_MAX_CATEGORIES = 4

const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four']

/** A category offered: one the user has, or one of the design's ten for a new user. Names are unique. */
export interface OnboardingCategory {
  name: string
  look: CategoryLook
}

export interface OnboardingCategoriesViewProps {
  /** In the order shown. Undefined while they load. */
  categories?: OnboardingCategory[]
  /** The names chosen, at most four. */
  selected: string[]
  /** The categories could not be loaded. */
  failed?: boolean
  /** A tap on a category: choose it, or clear it. */
  onToggle: (name: string) => void
  onBack: () => void
  /** "Start tracking": saves the choice and ends onboarding. */
  onFinish: () => void
  /** The choice is being saved: Start tracking is off, so a second tap saves nothing twice. */
  saving?: boolean
  onRetry: () => void
}

/**
 * Onboarding's categories step (03-Onboarding-categories): pick up to four for the Home strip. While four are
 * chosen the others fade, until one is cleared. "Add your own" comes with #122.
 */
export function OnboardingCategoriesView({
  categories,
  selected,
  failed = false,
  onToggle,
  onBack,
  onFinish,
  saving = false,
  onRetry,
}: OnboardingCategoriesViewProps) {
  const chosen = categories?.filter((category) => selected.includes(category.name)).length ?? 0
  const full = chosen >= ONBOARDING_MAX_CATEGORIES

  return (
    <OnboardingPage
      testID='onboarding-categories'
      step={3}
      footer={
        <View style={styles.actions}>
          <Button
            testID='onboarding-categories-back'
            kind='secondary'
            icon={ArrowLeft}
            label='Back'
            iconOnly
            onPress={onBack}
          />
          <Button
            testID='onboarding-finish'
            label='Start tracking'
            disabled={saving || failed || !categories}
            onPress={onFinish}
            style={styles.finish}
          />
        </View>
      }
    >
      <Text
        variant='label'
        tone='subtle'
        style={styles.stepLabel}
      >
        Step 2 of 2
      </Text>
      <Text
        variant='headingLg'
        accessibilityRole='header'
        style={styles.heading}
      >
        {'Where does most\nof it go?'}
      </Text>
      {/* On Android the count is part of this text: device tests find it by the paragraph's testID. */}
      <Text
        testID='onboarding-categories-text'
        variant='body'
        tone='muted'
        paragraph
        accessibilityLiveRegion='polite'
        style={styles.text}
      >
        Pick up to {COUNT_WORDS[ONBOARDING_MAX_CATEGORIES]}. These sit at the top of every picker and get their own
        strip on home.{' '}
        <Text
          testID='onboarding-count'
          variant='body'
          tone='secondary'
        >
          {chosen} of {ONBOARDING_MAX_CATEGORIES} selected
        </Text>
      </Text>
      {failed ? (
        <View
          testID='onboarding-categories-error'
          style={styles.problem}
        >
          <Text
            variant='caption'
            tone='danger'
            paragraph
          >
            Rose couldn’t load your categories. Your expenses are safe on this phone.
          </Text>
          <TextButton
            testID='onboarding-categories-retry'
            label='Try again'
            icon={RotateCw}
            onPress={onRetry}
          />
        </View>
      ) : categories ? (
        <>
          <View
            testID='onboarding-category-list'
            style={styles.chips}
          >
            {categories.map((category, index) => {
              const isSelected = selected.includes(category.name)
              const { look } = category
              return (
                <Chip
                  key={category.name}
                  testID={`onboarding-category-${index}`}
                  label={category.name}
                  size='l'
                  icon={look.kind === 'letter' ? undefined : look.icon}
                  letter={look.kind === 'letter' ? look : undefined}
                  selected={isSelected}
                  disabled={full && !isSelected}
                  onPress={() => onToggle(category.name)}
                />
              )
            })}
          </View>
          {full ? (
            <Text
              testID='onboarding-full-note'
              variant='meta'
              tone='brand'
              style={styles.note}
            >
              Four is the maximum. Remove one to swap it out.
            </Text>
          ) : null}
        </>
      ) : null}
    </OnboardingPage>
  )
}
