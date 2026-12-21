import { fireEvent, render, screen } from '@testing-library/react-native'
import { AboutScreen } from './about-screen'

const mockRouter = { back: jest.fn() }

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }))
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.3.7' } }))

describe('AboutScreen', () => {
  it('shows the version from the app config', async () => {
    await render(<AboutScreen />)

    expect(screen.getByText('Version 1.3.7')).toBeTruthy()
  })

  it('goes back to Settings', async () => {
    await render(<AboutScreen />)

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })
})
