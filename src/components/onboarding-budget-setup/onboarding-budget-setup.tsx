import { Text } from '@/components/ui/text/text'
import { useMonthlyBudget } from '@/hooks/use-monthly-budget'
import React, { forwardRef, useCallback, useImperativeHandle, useState } from 'react'
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native'
import { styles } from './onboarding-budget-setup.style'

const SUGGESTED_BUDGET = 50000

interface OnboardingBudgetSetupProps {
  onSaved?: (value: number) => void
}

export interface OnboardingBudgetSetupRef {
  save: () => boolean
}

export const OnboardingBudgetSetup = forwardRef<OnboardingBudgetSetupRef, OnboardingBudgetSetupProps>(
  function OnboardingBudgetSetup({ onSaved }: OnboardingBudgetSetupProps, ref) {
    const { monthlyBudget, setMonthlyBudget } = useMonthlyBudget()
    const [value, setValue] = useState(String(monthlyBudget ?? SUGGESTED_BUDGET))

    const save = useCallback(() => {
      const n = Number(value)
      if (!Number.isFinite(n) || n <= 0) return false
      setMonthlyBudget(n)
      onSaved?.(n)
      return true
    }, [setMonthlyBudget, onSaved, value])

    useImperativeHandle(ref, () => ({ save }), [save])

    return (
      <KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', android: undefined })}>
        <View style={styles.container}>
          <Text variant='h3'>Set Your Monthly Budget</Text>
          <Text
            variant='pMd'
            color='muted'
          >
            You can change this later from Budget.
          </Text>
          <View style={styles.inputContainer}>
            <TextInput
              accessibilityLabel='Monthly Budget'
              inputMode='numeric'
              keyboardType='decimal-pad'
              value={value}
              onChangeText={setValue}
              placeholder='Enter amount'
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    )
  }
)
