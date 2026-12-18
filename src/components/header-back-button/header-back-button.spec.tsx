import { fireEvent, render } from '@testing-library/react-native'
import { useRouter } from 'expo-router'
import React from 'react'
import { HeaderBackButton } from './header-back-button'

jest.mock('expo-router', () => ({ useRouter: jest.fn() }))

describe('HeaderBackButton', () => {
  it('renders the back icon with testID', async () => {
    const { getAllByTestId } = await render(<HeaderBackButton />)
    // The icon is decorative: Lucide marks it aria-hidden.
    expect(getAllByTestId('header-back-icon', { includeHiddenElements: true })).toBeTruthy()
  })

  it('calls router.back by default, falls back to replace on error', async () => {
    const mockRouter = { back: jest.fn(), replace: jest.fn() }
    ;(useRouter as unknown as jest.Mock).mockReturnValue(mockRouter)

    const { getByTestId, rerender } = await render(<HeaderBackButton />)
    await fireEvent.press(getByTestId('header-back-button'))
    expect(mockRouter.back).toHaveBeenCalled()

    mockRouter.back.mockImplementationOnce(() => {
      throw new Error('fail')
    })
    ;(useRouter as unknown as jest.Mock).mockReturnValue(mockRouter)
    await rerender(<HeaderBackButton />)
    await fireEvent.press(getByTestId('header-back-button'))
    expect(mockRouter.replace).toHaveBeenCalledWith('/')
  })

  it('prefers custom onPress over router back', async () => {
    const onPress = jest.fn()
    const { getByTestId } = await render(<HeaderBackButton onPress={onPress} />)
    await fireEvent.press(getByTestId('header-back-button'))
    expect(onPress).toHaveBeenCalled()
  })
})
