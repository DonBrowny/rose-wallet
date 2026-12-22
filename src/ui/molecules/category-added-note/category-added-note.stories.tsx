import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { CategoryAddedNote } from './category-added-note'

const meta = {
  title: 'Molecules/CategoryAddedNote',
  component: CategoryAddedNote,
  args: { name: 'Pets' },
  argTypes: { name: { control: 'text' } },
} satisfies Meta<typeof CategoryAddedNote>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** A short name (68), and the longest a category can have. */
export const Names: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Pets (68)'>
        <CategoryAddedNote name='Pets' />
      </StorySection>
      <StorySection title='20 characters'>
        <CategoryAddedNote name='Kids school uniforms' />
      </StorySection>
    </StoryScroll>
  ),
}
