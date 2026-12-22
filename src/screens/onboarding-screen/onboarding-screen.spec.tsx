import * as categoriesRepository from '@/services/database/categories-repository'
import * as useCategories from '@/hooks/use-categories'
import * as smsPermission from '@/services/sms-parsing/sms-permission-service'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { act, fireEvent, render, waitFor } from '@testing-library/react-native'
import React from 'react'
import { BackHandler } from 'react-native'
import { OnboardingScreen } from './onboarding-screen'

// Mock useGetFavoriteCategories hook
jest.spyOn(useCategories, 'useGetFavoriteCategories').mockReturnValue({ data: undefined } as any)

// Mock the ESM native module to avoid transform issues in Jest
jest.mock('rose-sms-reader', () => ({
  checkSMSPermission: jest.fn(async () => ({ granted: true, canAskAgain: true, message: 'ok' })),
  requestSMSPermission: jest.fn(async () => ({ granted: true, canAskAgain: true, message: 'ok' })),
  isAvailable: jest.fn(async () => true),
  readSMS: jest.fn(async () => []),
}))

// Mock MMKV storage module
jest.mock('@/utils/mmkv/storage', () => ({
  storage: { set: jest.fn(), getBoolean: jest.fn(() => undefined) },
}))
jest.mock('@/hooks/use-monthly-budget', () => ({
  useMonthlyBudget: () => ({ monthlyBudget: 50000, setMonthlyBudget: jest.fn() }),
}))

// Mock categories repository
jest.spyOn(categoriesRepository, 'setFavoriteCategories').mockResolvedValue([])

jest.spyOn(smsPermission.SMSPermissionService, 'requestPermissionWithExplanation').mockResolvedValue({
  granted: true,
  canAskAgain: true,
  message: 'ok',
} as any)

// expo-router's exports cannot be spied on since expo-router 58, so the module is mocked.
const mockReplace = jest.fn()
const mockDismissTo = jest.fn()
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => ({ replace: mockReplace, dismissTo: mockDismissTo }),
}))

async function finishAllSteps() {
  const { getByText, getByLabelText } = await render(<OnboardingScreen />)

  // Step 0 -> Step 1 (Privacy)
  await act(async () => {
    await fireEvent.press(getByText('Get Started'))
  })

  // Step 1 -> Step 2 (Categories)
  await act(async () => {
    await fireEvent.press(getByText('Next'))
  })

  // Now on step 2: categories selection
  expect(getByText('Quick Categories')).toBeTruthy()

  // Select 4 categories
  await act(async () => {
    await fireEvent.press(getByText('Transportation'))
  })
  await act(async () => {
    await fireEvent.press(getByText('Food'))
  })
  await act(async () => {
    await fireEvent.press(getByText('Groceries'))
  })
  await act(async () => {
    await fireEvent.press(getByText('Utilities'))
  })

  // Step 2 -> Step 3 (Budget)
  await act(async () => {
    await fireEvent.press(getByText('Next'))
  })

  // Wait for categories to be saved and step to advance
  await waitFor(() => {
    expect(getByText('Set Your Monthly Budget')).toBeTruthy()
  })

  const input = getByLabelText('Monthly Budget')
  await act(async () => {
    await fireEvent.changeText(input, '4500')
  })

  await act(async () => {
    await fireEvent.press(getByText('Finish'))
  })
}

let backListeners: Parameters<typeof BackHandler.addEventListener>[1][] = []

async function pressAndroidBack() {
  let handled = false
  await act(async () => {
    handled = [...backListeners].reverse().some((listener) => listener({ type: 'hardwareBackPress', timeStamp: 0 }))
  })
  return handled
}

describe('OnboardingScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(storage.getBoolean).mockReturnValue(undefined)
    backListeners = []
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
      backListeners.push(listener)
      return { remove: () => (backListeners = backListeners.filter((other) => other !== listener)) }
    })
  })

  it('goes to the step before on Android Back, as the on-screen Back does, and leaves from the first', async () => {
    const { getByText } = await render(<OnboardingScreen />)
    await act(async () => {
      await fireEvent.press(getByText('Get Started'))
    })

    expect(await pressAndroidBack()).toBe(true)
    expect(getByText('Hi, I am Rose')).toBeTruthy()
    expect(await pressAndroidBack()).toBe(false)
  })

  it('renders first step and advances with Get Started', async () => {
    const { getByText } = await render(<OnboardingScreen />)
    expect(getByText('Hi, I am Rose')).toBeTruthy()

    // Advance from step 0 using Get Started
    await act(async () => {
      await fireEvent.press(getByText('Get Started'))
    })
    // Now privacy step
    expect(getByText('Privacy & Data Security')).toBeTruthy()
  })

  it('requests permission on privacy step Next', async () => {
    const { getByText } = await render(<OnboardingScreen />)
    await act(async () => {
      await fireEvent.press(getByText('Get Started'))
    })
    await act(async () => {
      await fireEvent.press(getByText('Next'))
    })
    await waitFor(() => expect(smsPermission.SMSPermissionService.requestPermissionWithExplanation).toHaveBeenCalled())
  })

  it('completes all steps and finishes onboarding', async () => {
    await finishAllSteps()

    expect(storage.set).toHaveBeenCalledWith(MMKV_KEYS.APP.ONBOARDING_COMPLETED, true)
    expect(mockReplace).toHaveBeenCalledWith('/(shared)/getting-started')
  })

  it('goes back to Home when getting started was already seen', async () => {
    jest.mocked(storage.getBoolean).mockImplementation((key) => key === MMKV_KEYS.APP.GETTING_STARTED_SEEN)

    await finishAllSteps()

    expect(mockDismissTo).toHaveBeenCalledWith('/')
    expect(mockReplace).not.toHaveBeenCalled()
  })
})
