import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Button } from '@/ui/atoms/button/button'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { StyleSheet } from 'react-native-unistyles'
import { ModalLayer } from './modal-layer'
import type { ModalPlacement } from './modal-layer.styles'

const meta = {
  title: 'Organisms/ModalLayer',
  component: ModalLayer,
  args: {
    visible: false,
    placement: 'bottom',
    onClose: () => {},
    children: null,
  },
  argTypes: {
    placement: { control: 'select', options: ['bottom', 'center'] },
    visible: { control: false },
    children: { control: false },
  },
} satisfies Meta<typeof ModalLayer>

export default meta

type Story = StoryObj<typeof meta>

function Demo({ placement }: { placement: ModalPlacement }) {
  const [visible, setVisible] = useState(false)
  const [closes, setCloses] = useState(0)
  const close = () => {
    setVisible(false)
    setCloses((count) => count + 1)
  }

  return (
    <>
      <Button
        kind='secondary'
        label={`Open (${placement})`}
        onPress={() => setVisible(true)}
      />
      <Text
        variant='caption'
        tone='muted'
      >
        {`Closed ${closes} times`}
      </Text>
      <ModalLayer
        visible={visible}
        onClose={close}
        placement={placement}
      >
        <Surface
          radius='lg'
          style={storyStyles.content}
        >
          <Text variant='body'>Tap the scrim or press Back to close.</Text>
        </Surface>
      </ModalLayer>
    </>
  )
}

/** Open the layer, then close it with a scrim tap or the back button. */
export const Playground: Story = {
  render: (args) => <Demo placement={args.placement} />,
}

/** The two placements: a sheet at the foot, a dialog in the middle. */
export const Placements: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='bottom'>
        <Demo placement='bottom' />
      </StorySection>
      <StorySection title='center'>
        <Demo placement='center' />
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  content: {
    padding: theme.spacing.xl,
    backgroundColor: theme.colors.surface2,
  },
}))
