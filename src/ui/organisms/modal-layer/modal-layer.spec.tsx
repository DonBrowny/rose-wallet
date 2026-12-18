import { getByHostType } from '@/test-utils/host-queries'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, Text } from 'react-native'
import { ModalLayer } from './modal-layer'
import * as stories from './modal-layer.stories'

const { Playground } = composeStories(stories)

async function renderLayer(props: Partial<Parameters<typeof ModalLayer>[0]> = {}) {
  const onClose = jest.fn()
  await render(
    <ModalLayer
      visible
      onClose={onClose}
      {...props}
    >
      <Text>Dialog content</Text>
    </ModalLayer>
  )
  return { onClose }
}

// React Native's Jest mock draws the Modal only while it is visible.
function modal() {
  return getByHostType('Modal')
}

describe('ModalLayer', () => {
  it('shows its content over a scrim when visible', async () => {
    await renderLayer({ testID: 'layer' })

    expect(screen.getByText('Dialog content')).toBeTruthy()
    expect(screen.getByTestId('layer-scrim', { includeHiddenElements: true })).toBeTruthy()
  })

  // The scrim is the first element of the Modal's window. Shown to TalkBack, it took the focus when
  // a dialog opened (seen on a Pixel 9), before the dialog's title.
  it('hides the scrim from TalkBack, so its focus starts on the content', async () => {
    await renderLayer({ testID: 'layer' })

    const scrim = screen.getByTestId('layer-scrim', { includeHiddenElements: true })
    expect(screen.queryByRole('button')).toBeNull()
    expect(scrim.props.importantForAccessibility).toBe('no-hide-descendants')
    expect(scrim.props.accessible).toBe(false)
  })

  it('shows nothing when not visible', async () => {
    await renderLayer({ visible: false })

    expect(screen.queryByText('Dialog content')).toBeNull()
  })

  it('closes on a scrim tap', async () => {
    const { onClose } = await renderLayer({ testID: 'layer' })

    await fireEvent.press(screen.getByTestId('layer-scrim', { includeHiddenElements: true }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes on the Android back button', async () => {
    const { onClose } = await renderLayer()

    await fireEvent(modal(), 'requestClose')

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('is a transparent, edge-to-edge Modal that fades in', async () => {
    await renderLayer()

    expect(modal().props).toMatchObject({
      transparent: true,
      animationType: 'fade',
      statusBarTranslucent: true,
      navigationBarTranslucent: true,
    })
  })

  it('passes onShow to the Modal', async () => {
    const onShow = jest.fn()
    await renderLayer({ onShow })

    await fireEvent(modal(), 'show')

    expect(onShow).toHaveBeenCalledTimes(1)
  })

  it('centres the content, 24 from the sides', async () => {
    await renderLayer({ testID: 'layer' })

    expect(StyleSheet.flatten(screen.getByTestId('layer-content').props.style)).toMatchObject({
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 24,
    })
  })

  it('renders the stories, and opens and closes the demo', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('button', { name: 'Open the layer' }))
    // The Scrim is the view drawn in overlayScrim (the story gives the layer no testID).
    const scrims = screen.container.queryAll(
      (node) => StyleSheet.flatten(node.props.style)?.backgroundColor === light.colors.overlayScrim
    )
    expect(scrims).toHaveLength(1)
    await fireEvent.press(scrims[0])
    expect(screen.getByText('Closed 1 times')).toBeTruthy()
  })
})
