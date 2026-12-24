import { LOADING_DELAY } from '@/hooks/use-after-delay'
import { light } from '@/theme/light'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { StartScreen } from './start-screen'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

describe('StartScreen', () => {
  it('is only the ground of the theme at first, and says what it does once it takes long', async () => {
    await render(<StartScreen />)

    expect(StyleSheet.flatten(screen.getByTestId('start-screen').props.style)).toMatchObject({
      flex: 1,
      backgroundColor: light.colors.bgScreen,
    })
    expect(screen.queryByText('Setting up app…')).toBeNull()

    await act(async () => jest.advanceTimersByTime(LOADING_DELAY))
    expect(screen.getByText('Setting up app…')).toBeTruthy()
  })

  it('says at once that the app cannot start and what to do, with the reason under it', async () => {
    const onRetry = jest.fn()
    await render(
      <StartScreen
        error='Migration error: disk full'
        onRetry={onRetry}
      />
    )

    expect(screen.getByRole('header', { name: 'Something went wrong' })).toBeTruthy()
    expect(
      screen.getByText(
        'Rose couldn’t get your data ready. Try again, and if it keeps happening, close the app and open it again.'
      )
    ).toBeTruthy()
    expect(screen.getByText('Migration error: disk full')).toBeTruthy()

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
