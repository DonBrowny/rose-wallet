import { Button } from '@/ui/atoms/button/button'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { StyleSheet } from 'react-native-unistyles'
import { ModalLayer } from './modal-layer'

const meta = {
  title: 'Organisms/ModalLayer',
  component: ModalLayer,
  args: {
    visible: false,
    onClose: () => {},
    children: null,
  },
  argTypes: {
    visible: { control: false },
    children: { control: false },
  },
} satisfies Meta<typeof ModalLayer>

export default meta

type Story = StoryObj<typeof meta>

function Demo() {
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
        label='Open the layer'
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

/** Open the layer, then close it with a scrim tap or the back button. ConfirmDialog sits on it. */
export const Playground: Story = {
  render: () => <Demo />,
}

const storyStyles = StyleSheet.create((theme) => ({
  content: {
    padding: theme.spacing.xl,
    backgroundColor: theme.colors.surface2,
  },
}))
