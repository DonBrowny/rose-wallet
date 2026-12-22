import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { StyleSheet } from 'react-native-unistyles'
import { NewCategoryOption } from './new-category-option'

function noop() {}

const meta = {
  title: 'Molecules/NewCategoryOption',
  component: NewCategoryOption,
  args: { onPress: noop, showPressed: false, style: { width: 84 } },
  argTypes: { showPressed: { control: 'boolean' }, onPress: { control: false }, style: { control: false } },
} satisfies Meta<typeof NewCategoryOption>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** At rest and held down. */
export const Pressed: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='rest · pressed'>
        <StoryRow>
          <NewCategoryOption
            onPress={noop}
            style={storyStyles.cell}
          />
          <NewCategoryOption
            onPress={noop}
            showPressed
            style={storyStyles.cell}
          />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create({
  cell: { width: 84 },
})
