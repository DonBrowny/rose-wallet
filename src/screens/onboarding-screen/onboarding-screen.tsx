import {
  OnboardingBudgetSetup,
  OnboardingBudgetSetupRef,
} from '@/components/onboarding-budget-setup/onboarding-budget-setup'
import { OnboardingCategories, OnboardingCategoriesRef } from '@/components/onboarding-categories/onboarding-categories'
import { OnboardingIntro } from '@/components/onboarding-intro/onboarding-intro'
import { OnboardingPrivacy } from '@/components/onboarding-privacy/onboarding-privacy'
import { Button } from '@/components/ui/button/button'
import { ProgressStepper } from '@/components/ui/progress-stepper/progress-stepper'
import { useGetFavoriteCategories } from '@/hooks/use-categories'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { useRouter } from 'expo-router'
import { ArrowLeft, ArrowRight } from 'lucide-react-native'
import React, { useEffect, useRef, useState } from 'react'
import { BackHandler, View } from 'react-native'
import Animated, { FadeInLeft, FadeInRight, FadeOutLeft, FadeOutRight } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useUnistyles } from 'react-native-unistyles'
import { styles } from './onboarding-screen.styles'

const TOTAL_STEPS = 4

export function OnboardingScreen() {
  const router = useRouter()
  const { theme } = useUnistyles()
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState<'next' | 'back'>('next')
  const categoriesRef = useRef<OnboardingCategoriesRef>(null)
  const budgetRef = useRef<OnboardingBudgetSetupRef>(null)
  const { data: existingFavorites } = useGetFavoriteCategories()
  const favoriteNames = existingFavorites?.map((c) => c.name)

  const goNext = () => {
    setStep((s) => {
      const target = Math.min(TOTAL_STEPS - 1, s + 1)
      setDirection('next')
      return target
    })
  }

  const goBack = () => {
    setStep((s) => {
      const target = Math.max(0, s - 1)
      setDirection('back')
      return target
    })
  }

  // Android Back does what the on-screen Back does: the step before, and out of onboarding from the first.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false
      setDirection('back')
      setStep(step - 1)
      return true
    })
    return () => subscription.remove()
  }, [step])

  const handlePermissionRequest = async () => {
    await SMSPermissionService.requestPermissionWithExplanation()
    goNext()
  }

  const handleCategoriesNext = async () => {
    const saved = await categoriesRef.current?.save()
    if (saved === false) {
      return
    }
    goNext()
  }

  const handleFinish = () => {
    const saved = budgetRef.current?.save()
    if (saved === false) {
      return
    }
    storage.set(MMKV_KEYS.APP.ONBOARDING_COMPLETED, true)
    const hasSeenGettingStarted = storage.getBoolean(MMKV_KEYS.APP.GETTING_STARTED_SEEN)
    if (!hasSeenGettingStarted) {
      router.replace('/(shared)/getting-started')
      return
    }
    router.dismissTo('/')
  }

  return (
    <SafeAreaView style={styles.container}>
      <ProgressStepper
        currentIndex={step}
        total={TOTAL_STEPS}
        style={styles.stepper}
      />

      <Animated.View
        key={step}
        entering={(direction === 'next' ? FadeInRight : FadeInLeft).duration(200)}
        exiting={(direction === 'next' ? FadeOutLeft : FadeOutRight).duration(200)}
        style={styles.content}
      >
        {step === 0 && <OnboardingIntro />}
        {step === 1 && <OnboardingPrivacy />}
        {step === 2 && (
          <OnboardingCategories
            ref={categoriesRef}
            existingFavorites={favoriteNames}
          />
        )}
        {step === 3 && <OnboardingBudgetSetup ref={budgetRef} />}
      </Animated.View>

      {step === 0 ? (
        <View style={styles.buttonContainer}>
          <Button
            title='Get Started'
            onPress={goNext}
            containerStyle={styles.ctaButton}
          />
        </View>
      ) : (
        <View style={styles.footer}>
          <>
            <Button
              title='Back'
              type='outline'
              onPress={goBack}
              disabled={step === 0}
              leftIcon={
                <ArrowLeft
                  size={18}
                  color={theme.legacy.colors.primary}
                />
              }
              containerStyle={styles.footerButton}
            />
            {step < TOTAL_STEPS - 1 ? (
              <Button
                title='Next'
                onPress={step === 1 ? handlePermissionRequest : step === 2 ? handleCategoriesNext : goNext}
                rightIcon={
                  <ArrowRight
                    size={18}
                    color={theme.legacy.colors.surface}
                  />
                }
                containerStyle={styles.footerButton}
              />
            ) : (
              <Button
                title='Finish'
                onPress={handleFinish}
                containerStyle={styles.footerButton}
              />
            )}
          </>
        </View>
      )}
    </SafeAreaView>
  )
}
