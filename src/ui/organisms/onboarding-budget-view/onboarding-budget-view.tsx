import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { BudgetInput } from '@/ui/organisms/budget-input/budget-input'
import { OnboardingPage } from '@/ui/organisms/onboarding-page/onboarding-page'
import { ArrowLeft } from 'lucide-react-native'
import { View } from 'react-native'
import { styles } from './onboarding-budget-view.styles'

export interface OnboardingBudgetViewProps {
  /** The budget, in rupees. */
  budget: number
  /** The line under the amount: "≈ ₹1,935 a day across 31 days" (perDayHint). */
  hint: string
  onBudgetChange: (value: number) => void
  onBack: () => void
  /** Keeps the budget shown. */
  onContinue: () => void
  /** Goes on without setting a budget: Home then asks for one. */
  onSkip: () => void
}

/** Onboarding's budget step (02-Onboarding-budget): one number for the month. */
export function OnboardingBudgetView({
  budget,
  hint,
  onBudgetChange,
  onBack,
  onContinue,
  onSkip,
}: OnboardingBudgetViewProps) {
  return (
    <OnboardingPage
      testID='onboarding-budget'
      step={2}
      footer={
        <>
          <TextButton
            testID='onboarding-skip-budget'
            label='Skip for now'
            onPress={onSkip}
            style={styles.skip}
          />
          <View style={styles.actions}>
            <Button
              testID='onboarding-budget-back'
              kind='secondary'
              icon={ArrowLeft}
              label='Back'
              iconOnly
              onPress={onBack}
            />
            <Button
              testID='onboarding-continue'
              label='Continue'
              onPress={onContinue}
              style={styles.continue}
            />
          </View>
        </>
      }
    >
      <Text
        variant='label'
        tone='subtle'
        style={styles.stepLabel}
      >
        Step 1 of 2
      </Text>
      <Text
        variant='headingLg'
        accessibilityRole='header'
        style={styles.heading}
      >
        {'What can you spend\nthis month?'}
      </Text>
      <Text
        variant='body'
        tone='muted'
        paragraph
        style={styles.text}
      >
        One number is enough to start. Change it at any time from Home.
      </Text>
      <BudgetInput
        testID='onboarding-budget-input'
        value={budget}
        hint={hint}
        onValueChange={onBudgetChange}
        style={styles.input}
      />
    </OnboardingPage>
  )
}
