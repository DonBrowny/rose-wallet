import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { BehindSheets } from '@/ui/organisms/bottom-sheet/sheet-host'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { ReceiptAddSheet } from './receipt-add-sheet'

const noop = () => {}

const meta = {
  title: 'Organisms/ReceiptAddSheet',
  component: ReceiptAddSheet,
  args: { visible: false, onClose: noop, onTakePhoto: noop, onChooseFiles: noop, hasCamera: true },
  argTypes: { visible: { control: false } },
} satisfies Meta<typeof ReceiptAddSheet>

export default meta

type Story = StoryObj<typeof meta>

/** The line says what was chosen last. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [visible, setVisible] = useState(args.visible)
    const [last, setLast] = useState('Nothing')

    function close(what: string) {
      setVisible(false)
      setLast(what)
    }

    return (
      <BehindSheets>
        <Button
          label='Open the sheet'
          onPress={() => setVisible(true)}
        />
        <Text testID='receipt-story-last'>{last}</Text>
        <ReceiptAddSheet
          {...args}
          visible={visible}
          onClose={() => close('Closed')}
          onTakePhoto={() => close('A photo')}
          onChooseFiles={() => close('Files')}
        />
      </BehindSheets>
    )
  },
}

/** 87. */
export const Open: Story = { ...Playground, args: { visible: true } }

/** A phone with no camera app. */
export const NoCamera: Story = { ...Playground, args: { visible: true, hasCamera: false } }
