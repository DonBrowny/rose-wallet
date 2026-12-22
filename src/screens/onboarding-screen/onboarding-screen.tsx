import { useGetAllCategories, useSaveOnboardingCategories } from '@/hooks/use-categories'
import { useMonthlyBudget } from '@/hooks/use-monthly-budget'
import { useSmsAccess } from '@/hooks/use-sms-access'
import { useToday } from '@/hooks/use-today'
import { askSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { perDayHint } from '@/ui/organisms/budget-input/budget-input'
import { OnboardingBudgetView } from '@/ui/organisms/onboarding-budget-view/onboarding-budget-view'
import {
  ONBOARDING_MAX_CATEGORIES,
  OnboardingCategoriesView,
} from '@/ui/organisms/onboarding-categories-view/onboarding-categories-view'
import { OnboardingPrivacyView } from '@/ui/organisms/onboarding-privacy-view/onboarding-privacy-view'
import { monthDays } from '@/utils/date/month-days'
import { storage } from '@/utils/mmkv/storage'
import { useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { BackHandler } from 'react-native'
import { onboardingChoice } from './onboarding-choice'

type Step = 'privacy' | 'budget' | 'categories'

const STEP_BEFORE: Record<Step, Step | null> = { privacy: null, budget: 'privacy', categories: 'budget' }

/** The budget offered when none is saved: the amount 02 draws. */
export const DEFAULT_BUDGET = 60000

/**
 * Onboarding: privacy, budget, categories. Nothing is saved before "Start tracking", so leaving half way changes
 * nothing. Shown again from Settings, it starts from what is saved and keeps every expense.
 */
export function OnboardingScreen() {
  const router = useRouter()
  const now = useToday()
  const [step, setStep] = useState<Step>('privacy')
  const sms = useSmsAccess(now)
  const [asking, setAsking] = useState(false)
  // Set at once, unlike the state: a second tap in the same frame asks nothing twice.
  const askingRef = useRef(false)
  const { monthlyBudget, setMonthlyBudget } = useMonthlyBudget()
  const [budget, setBudget] = useState(monthlyBudget ?? DEFAULT_BUDGET)
  const [budgetSkipped, setBudgetSkipped] = useState(false)
  const all = useGetAllCategories()
  // Names added with "Add your own": saved with the rest on Start tracking.
  const [added, setAdded] = useState<string[]>([])
  const choice = all.data ? onboardingChoice(all.data, added) : undefined
  // The user's choice; until the first tap, the one onboardingChoice starts with.
  const [chosen, setChosen] = useState<string[]>()
  const selected = chosen ?? choice?.selected ?? []
  const save = useSaveOnboardingCategories()

  // Android Back does what the on-screen Back does: the step before, and out of onboarding from the first.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      const before = STEP_BEFORE[step]
      if (!before) return false
      setStep(before)
      return true
    })
    return () => subscription.remove()
  }, [step])

  // SMS access is asked for here, whatever the answer: Home shows its banner if it was refused.
  async function start() {
    if (askingRef.current) return
    askingRef.current = true
    setAsking(true)
    await askSmsAccess()
    askingRef.current = false
    setAsking(false)
    setStep('budget')
  }

  function toggle(name: string) {
    setChosen(selected.includes(name) ? selected.filter((other) => other !== name) : [...selected, name])
  }

  // A new name is chosen at once while there is room on the strip.
  function add(name: string) {
    setAdded((current) => [...current, name])
    if (selected.length < ONBOARDING_MAX_CATEGORIES) setChosen([...selected, name])
  }

  function finish() {
    if (!choice) return
    save.mutate(
      { offered: choice.offered.map((category) => category.name), chosen: selected },
      {
        onSuccess: () => {
          if (!budgetSkipped) setMonthlyBudget(budget)
          storage.set(MMKV_KEYS.APP.ONBOARDING_COMPLETED, true)
          if (!storage.getBoolean(MMKV_KEYS.APP.GETTING_STARTED_SEEN)) {
            router.replace('/(shared)/getting-started')
            return
          }
          router.dismissTo('/')
        },
        onError: () => showToast({ message: 'Couldn’t save your categories. Try again.', tone: 'warning' }),
      }
    )
  }

  if (step === 'privacy') {
    return (
      <OnboardingPrivacyView
        smsNote={sms.granted === false}
        starting={asking}
        onStart={start}
      />
    )
  }

  if (step === 'budget') {
    return (
      <OnboardingBudgetView
        budget={budget}
        hint={perDayHint(budget, monthDays(now).daysInMonth)}
        onBudgetChange={setBudget}
        onBack={() => setStep('privacy')}
        onContinue={() => {
          setBudgetSkipped(false)
          setStep('categories')
        }}
        onSkip={() => {
          setBudgetSkipped(true)
          setStep('categories')
        }}
      />
    )
  }

  return (
    <OnboardingCategoriesView
      categories={choice?.offered}
      selected={selected}
      failed={all.isLoadingError}
      saving={save.isPending}
      onToggle={toggle}
      onAdd={add}
      onBack={() => setStep('budget')}
      onFinish={finish}
      onRetry={() => all.refetch()}
    />
  )
}
