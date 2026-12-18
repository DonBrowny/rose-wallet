import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Modal, StyleSheet, Text } from 'react-native'
import { Scrim } from '@/ui/atoms/scrim/scrim'
import { ModalLayer } from './modal-layer'
import * as stories from './modal-layer.stories'

const { Playground } = composeStories(stories)

function renderLayer(props: Partial<Parameters<typeof ModalLayer>[0]> = {}) {
  const onClose = jest.fn()
  render(
    <ModalLayer
      visible
      onClose={onClose}
      {...props}
    >
      <Text>Dialog content</Text>
    </ModalLayer>
  )
  return { onClose, modal: screen.UNSAFE_getByType(Modal) }
}

describe('ModalLayer', () => {
  it('shows its content over a scrim when visible', () => {
    renderLayer({ testID: 'layer' })

    expect(screen.getByText('Dialog content')).toBeTruthy()
    expect(screen.getByTestId('layer-scrim', { includeHiddenElements: true })).toBeTruthy()
  })

  // The scrim is the first element of the Modal's window. Shown to TalkBack, it took the focus when
  // a dialog opened (seen on a Pixel 9), before the dialog's title.
  it('hides the scrim from TalkBack, so its focus starts on the content', () => {
    renderLayer({ testID: 'layer' })

    const scrim = screen.getByTestId('layer-scrim', { includeHiddenElements: true })
    expect(screen.queryByRole('button')).toBeNull()
    expect(scrim.props.importantForAccessibility).toBe('no-hide-descendants')
    expect(scrim.props.accessible).toBe(false)
  })

  it('shows nothing when not visible', () => {
    renderLayer({ visible: false })

    expect(screen.queryByText('Dialog content')).toBeNull()
  })

  it('closes on a scrim tap', () => {
    const { onClose } = renderLayer({ testID: 'layer' })

    fireEvent.press(screen.getByTestId('layer-scrim', { includeHiddenElements: true }))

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

  it('passes onShow to the Modal', () => {
    const onShow = jest.fn()
    const { modal } = renderLayer({ onShow })

    fireEvent(modal, 'show')

    expect(onShow).toHaveBeenCalledTimes(1)
  })

  it('centres the content, 24 from the sides', () => {
    renderLayer({ testID: 'layer' })

    expect(StyleSheet.flatten(screen.getByTestId('layer-content').props.style)).toMatchObject({
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 24,
    })
  })

  it('renders the stories, and opens and closes the demo', () => {
    render(<Playground />)
    fireEvent.press(screen.getByRole('button', { name: 'Open the layer' }))
    fireEvent.press(screen.UNSAFE_getByType(Scrim))
    expect(screen.getByText('Closed 1 times')).toBeTruthy()
  })
})
