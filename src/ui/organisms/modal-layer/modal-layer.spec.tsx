import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Modal, StyleSheet, Text } from 'react-native'
import { ModalLayer } from './modal-layer'
import * as stories from './modal-layer.stories'

const { Playground, Placements } = composeStories(stories)

function renderLayer(props: Partial<Parameters<typeof ModalLayer>[0]> = {}) {
  const onClose = jest.fn()
  render(
    <ModalLayer
      visible
      onClose={onClose}
      placement='bottom'
      {...props}
    >
      <Text>Sheet content</Text>
    </ModalLayer>
  )
  return { onClose, modal: screen.UNSAFE_getByType(Modal) }
}

describe('ModalLayer', () => {
  it('shows its content over a scrim when visible', () => {
    renderLayer()

    expect(screen.getByText('Sheet content')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy()
  })

  it('shows nothing when not visible', () => {
    renderLayer({ visible: false })

    expect(screen.queryByText('Sheet content')).toBeNull()
  })

  it('closes on a scrim tap', () => {
    const { onClose } = renderLayer()

    fireEvent.press(screen.getByRole('button', { name: 'Close' }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes on the Android back button', () => {
    const { onClose, modal } = renderLayer()

    fireEvent(modal, 'requestClose')

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('is a transparent, edge-to-edge Modal that fades in', () => {
    const { modal } = renderLayer()

    expect(modal.props).toMatchObject({
      transparent: true,
      animationType: 'fade',
      statusBarTranslucent: true,
      navigationBarTranslucent: true,
    })
  })

  it('passes onShow to the Modal, and a label to the scrim', () => {
    const onShow = jest.fn()
    const { modal } = renderLayer({ onShow, closeLabel: 'Close the budget sheet' })

    fireEvent(modal, 'show')

    expect(onShow).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Close the budget sheet' })).toBeTruthy()
  })

  it('lays a sheet at the foot and a dialog in the middle, 24 from the sides', () => {
    renderLayer({ testID: 'layer' })
    const bottom = StyleSheet.flatten(screen.getByTestId('layer-content').props.style)
    expect(bottom).toMatchObject({ flex: 1, justifyContent: 'flex-end' })

    renderLayer({ placement: 'center', testID: 'layer' })
    const center = StyleSheet.flatten(screen.getByTestId('layer-content').props.style)
    expect(center).toMatchObject({ flex: 1, justifyContent: 'center', paddingHorizontal: 24 })
  })

  it('renders the stories, and opens and closes the demo', () => {
    render(<Playground />)
    fireEvent.press(screen.getByRole('button', { name: 'Open (bottom)' }))
    fireEvent.press(screen.getByRole('button', { name: 'Close' }))
    expect(screen.getByText('Closed 1 times')).toBeTruthy()

    render(<Placements />)
    expect(screen.getByRole('button', { name: 'Open (center)' })).toBeTruthy()
  })
})
