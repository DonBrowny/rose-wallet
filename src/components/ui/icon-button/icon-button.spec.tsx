import { fireEvent, render } from '@testing-library/react-native'
import { Text } from 'react-native'
import { IconButton } from './icon-button'

describe('IconButton', () => {
  it('renders children correctly', async () => {
    const { getByText } = await render(
      <IconButton>
        <Text>Test Child</Text>
      </IconButton>
    )
    expect(getByText('Test Child')).toBeTruthy()
  })

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn()
    const { getByText } = await render(
      <IconButton onPress={onPress}>
        <Text>Press Me</Text>
      </IconButton>
    )
    await fireEvent.press(getByText('Press Me'))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('does not call onPress when disabled', async () => {
    const onPress = jest.fn()
    const { getByText } = await render(
      <IconButton
        onPress={onPress}
        disabled
      >
        <Text>Disabled Button</Text>
      </IconButton>
    )
    await fireEvent.press(getByText('Disabled Button'))
    expect(onPress).not.toHaveBeenCalled()
  })

  it('passes testID to pressable', async () => {
    const { getByTestId } = await render(
      <IconButton testID='icon-btn'>
        <Text>Test</Text>
      </IconButton>
    )
    expect(getByTestId('icon-btn')).toBeTruthy()
  })

  it('applies custom style prop', async () => {
    const customStyle = { marginTop: 10 }
    const { getByTestId } = await render(
      <IconButton
        testID='styled-btn'
        style={customStyle}
      >
        <Text>Styled</Text>
      </IconButton>
    )
    const button = getByTestId('styled-btn')
    expect(button.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ marginTop: 10 })]))
  })
})
