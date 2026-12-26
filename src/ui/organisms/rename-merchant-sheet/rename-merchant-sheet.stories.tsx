import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { BehindSheets } from '@/ui/organisms/bottom-sheet/sheet-host'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { RenameMerchantSheet } from './rename-merchant-sheet'

const noop = () => {}

const meta = {
  title: 'Organisms/RenameMerchantSheet',
  component: RenameMerchantSheet,
  args: { visible: true, name: 'SWIGGY INSTAMART', onClose: noop, onRename: noop },
  argTypes: { visible: { control: false }, startName: { control: false } },
} satisfies Meta<typeof RenameMerchantSheet>

export default meta

type Story = StoryObj<typeof meta>

/** Open it, type a name and Save. */
export const Playground: Story = {
  args: { visible: false },
  render: function PlaygroundStory(args) {
    const [visible, setVisible] = useState(args.visible)
    const [name, setName] = useState(args.name)

    return (
      <BehindSheets>
        <Text>{name}</Text>
        <Button
          label='Rename'
          onPress={() => setVisible(true)}
        />
        <RenameMerchantSheet
          {...args}
          visible={visible}
          name={name}
          onClose={() => setVisible(false)}
          onRename={setName}
        />
      </BehindSheets>
    )
  },
}

/** As it opens: the name it has, and Save is off. */
export const Open: Story = {}

/** A name that finds no merchant: it says so, and Save is off. */
export const Unusable: Story = { args: { startName: 'Unknown' } }
