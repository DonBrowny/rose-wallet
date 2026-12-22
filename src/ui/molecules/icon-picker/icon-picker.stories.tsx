import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { iconChoices, PICKER_ICONS, type CategoryIconKey } from '@/utils/category/category-icons'
import type { CategoryLetterLook } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { IconPicker } from './icon-picker'

const PETS_LETTER: CategoryLetterLook = { kind: 'letter', letter: 'P', slot: 6 }

const meta = {
  title: 'Molecules/IconPicker',
  component: IconPicker,
  args: {
    letter: PETS_LETTER,
    icons: PICKER_ICONS,
    value: 'paw-print',
    onChange: () => {},
  },
  argTypes: { letter: { control: false }, icons: { control: false } },
} satisfies Meta<typeof IconPicker>

export default meta

type Story = StoryObj<typeof meta>

/** A tap chooses an icon; the first cell keeps the letter. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [value, setValue] = useState<CategoryIconKey | null>(args.value)

    return (
      <IconPicker
        {...args}
        value={value}
        onChange={setValue}
      />
    )
  },
}

/** As 73 draws it: paw print chosen. */
export const IconChosen: Story = {
  args: { testID: 'icon-picker' },
}

/** The letter chosen, and the bone cell pressed. */
export const LetterChosen: Story = {
  args: { value: null, showPressed: 'bone' },
}

/** A built-in category: its own icon (fork and knife) after the letter, chosen; the grid runs to a fifth row. */
export const BuiltIn: Story = {
  args: {
    letter: { kind: 'letter', letter: 'F', slot: 0 },
    icons: iconChoices('utensils'),
    value: 'utensils',
  },
}

/** In 320 dp: a 360 dp phone less the 20 at each side. */
export const Narrow: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='At 360 dp wide'>
        <View style={storyStyles.narrow}>
          <IconPicker {...args} />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create(() => ({
  narrow: {
    width: 320,
  },
}))
