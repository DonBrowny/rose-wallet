import { getByHostType } from '@/test-utils/host-queries'
import { fireEvent, render } from '@testing-library/react-native'
import { SuccessState } from './success-state'

jest.mock('lottie-react-native', () => 'LottieView')

describe('SuccessState', () => {
  const mockOnButtonPress = jest.fn()
  const mockOnAnimationFinish = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders title correctly', async () => {
    const { getByText } = await render(<SuccessState title='All Done!' />)
    expect(getByText('All Done!')).toBeTruthy()
  })

  it('renders description when provided', async () => {
    const { getByText } = await render(
      <SuccessState
        title='All Done!'
        description='You have completed all tasks'
      />
    )
    expect(getByText('You have completed all tasks')).toBeTruthy()
  })

  it('does not render description when not provided', async () => {
    const { queryByText } = await render(<SuccessState title='All Done!' />)
    expect(queryByText('You have completed all tasks')).toBeNull()
  })

  it('does not render button when buttonTitle is not provided', async () => {
    const { queryByText } = await render(<SuccessState title='All Done!' />)
    expect(queryByText('Back to Home')).toBeNull()
  })

  it('renders button when buttonTitle and onButtonPress are provided', async () => {
    const { getByText } = await render(
      <SuccessState
        title='All Done!'
        buttonTitle='Continue'
        onButtonPress={mockOnButtonPress}
      />
    )
    expect(getByText('Continue')).toBeTruthy()
  })

  it('calls onButtonPress when button is pressed', async () => {
    const { getByText } = await render(
      <SuccessState
        title='All Done!'
        buttonTitle='Continue'
        onButtonPress={mockOnButtonPress}
      />
    )
    await fireEvent.press(getByText('Continue'))
    expect(mockOnButtonPress).toHaveBeenCalledTimes(1)
  })

  it('passes onAnimationFinish to LottieView', async () => {
    await render(
      <SuccessState
        title='All Done!'
        onAnimationFinish={mockOnAnimationFinish}
      />
    )
    const lottieView = getByHostType('LottieView')
    expect(lottieView.props.onAnimationFinish).toBe(mockOnAnimationFinish)
  })
})
