import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ColourPicker } from './colour-picker'

const meta = {
  title: 'Molecules/ColourPicker',
  component: ColourPicker,
  args: { value: 6, onChange: () => {} },
  // Room for the ring outside the swatches at the edges.
  decorators: [
    (Story) => (
      <View style={storyStyles.frame}>
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof ColourPicker>

export default meta

type Story = StoryObj<typeof meta>

/** A tap chooses a colour. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [value, setValue] = useState(args.value)

    return (
      <ColourPicker
        {...args}
        value={value}
        onChange={setValue}
      />
    )
  },
}

/** As 73 draws it: colour 7 chosen. */
export const Chosen: Story = {
  args: { testID: 'colour-picker' },
}

/** The first colour chosen, at the corner of the grid, and colour 3 pressed. */
export const FirstChosen: Story = {
  args: { value: 0, showPressed: 2 },
}

/** In 320 dp: a 360 dp phone less the 20 at each side. Six still fit in a row. */
export const Narrow: Story = {
  decorators: [
    (Story) => (
      <View style={storyStyles.narrow}>
        <Story />
      </View>
    ),
  ],
}

const storyStyles = StyleSheet.create((theme) => ({
  frame: {
    padding: theme.spacing.md,
  },
  narrow: {
    width: 320,
  },
}))
