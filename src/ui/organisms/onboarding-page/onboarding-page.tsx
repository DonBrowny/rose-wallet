import { StepDots } from '@/ui/atoms/step-dots/step-dots'
import type { ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { styles } from './onboarding-page.styles'

/** How many steps onboarding has: privacy, budget, categories. */
export const ONBOARDING_STEPS = 3

export interface OnboardingPageProps {
  /** The step shown, from 1: it and the steps before it are drawn done. */
  step: number
  /** The step's content. It scrolls when it is taller than the screen. */
  children: ReactNode
  /** The step's actions, kept at the foot of the screen. */
  footer: ReactNode
  /** The content gets `${testID}-content`, the bars `${testID}-bars`, the actions `${testID}-footer`. */
  testID?: string
}

/** A page of onboarding (01 to 03): the step bars, the content, and the actions at the foot. */
export function OnboardingPage({ step, children, footer, testID }: OnboardingPageProps) {
  return (
    <View
      testID={testID}
      style={styles.page}
    >
      {/* Not read: the budget and categories steps say "Step 1 of 2" in words, and the privacy page is no step. */}
      <View
        importantForAccessibility='no-hide-descendants'
        style={styles.bars}
      >
        <StepDots
          testID={testID ? `${testID}-bars` : undefined}
          total={ONBOARDING_STEPS}
          step={step}
          size='thin'
        />
      </View>
      <ScrollView
        testID={testID ? `${testID}-content` : undefined}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {children}
      </ScrollView>
      <View
        testID={testID ? `${testID}-footer` : undefined}
        style={styles.footer}
      >
        {footer}
      </View>
    </View>
  )
}
