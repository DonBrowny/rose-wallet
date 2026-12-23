import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { themeNames, themes } from '@/theme/themes'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ThemePicker } from './theme-picker'

const noop = () => {}

const meta = {
  title: 'Molecules/ThemePicker',
  component: ThemePicker,
  args: { value: 'light', onChange: noop, testID: 'theme' },
  argTypes: { value: { control: 'select', options: themeNames } },
} satisfies Meta<typeof ThemePicker>

export default meta

type Story = StoryObj<typeof meta>

/** A tap moves the mark. It does not change the gallery's theme: that is the app's setting. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [value, setValue] = useState(args.value)

    return (
      <ThemePicker
        {...args}
        value={value}
        onChange={setValue}
      />
    )
  },
}

/** Each theme chosen (12). */
export const Chosen: Story = {
  render: () => (
    <StoryScroll>
      {themeNames.map((name) => (
        <StorySection
          key={name}
          title={themes[name].name}
        >
          <ThemePicker
            testID={`theme-in-${name}`}
            value={name}
            onChange={noop}
          />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** The card on a phone 360 dp wide, 20 from its sides. */
export const Narrow: Story = {
  args: { value: 'extraDark' },
  render: (args) => (
    <View style={storyStyles.narrow}>
      <ThemePicker {...args} />
    </View>
  ),
}

const storyStyles = StyleSheet.create({
  narrow: {
    width: 320,
  },
})
