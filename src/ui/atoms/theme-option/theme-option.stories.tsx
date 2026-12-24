import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { themeChoices } from '@/theme/themes'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { StyleSheet } from 'react-native-unistyles'
import { ThemeOption } from './theme-option'

const meta = {
  title: 'Atoms/ThemeOption',
  component: ThemeOption,
  args: { theme: 'dark', selected: false, showPressed: false },
  argTypes: { theme: { control: 'select', options: themeChoices } },
} satisfies Meta<typeof ThemeOption>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. A tap chooses the option, a second one clears it. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [selected, setSelected] = useState(args.selected)

    return (
      <ThemeOption
        {...args}
        selected={selected}
        onPress={() => setSelected((value) => !value)}
        style={storyStyles.option}
      />
    )
  },
}

const STATES = [
  { title: 'resting' },
  { title: 'chosen', selected: true },
  { title: 'pressed', showPressed: true },
  { title: 'chosen and pressed', selected: true, showPressed: true },
]

/** System's swatch and each theme's, resting, chosen and pressed. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      {STATES.map(({ title, ...state }) => (
        <StorySection
          key={title}
          title={title}
        >
          <StoryRow>
            {themeChoices.map((theme) => (
              <ThemeOption
                key={theme}
                testID={`${title}-${theme}`}
                theme={theme}
                {...state}
                style={storyStyles.option}
              />
            ))}
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

// About the width of one of the four in Settings, on a 412 dp phone.
const storyStyles = StyleSheet.create({
  option: {
    width: 80,
  },
})
