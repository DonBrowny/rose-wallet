import { LOADING_DELAY } from '@/hooks/use-after-delay'
import { light } from '@/theme/light'
import { act, render, screen } from '@testing-library/react-native'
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

  it('says at once why the app cannot start', async () => {
    await render(<StartScreen error='Migration error: disk full' />)

    expect(screen.getByText('Migration error: disk full')).toBeTruthy()
  })
})
