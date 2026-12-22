import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { CloseMatchNote } from './close-match-note'

function noop() {}

const meta = {
  title: 'Molecules/CloseMatchNote',
  component: CloseMatchNote,
  args: { name: 'Groceries', onUse: noop },
  argTypes: { name: { control: 'text' }, onUse: { control: false } },
} satisfies Meta<typeof CloseMatchNote>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** A short name (67), and the longest a category can have. */
export const Names: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Groceries (67)'>
        <CloseMatchNote
          name='Groceries'
          onUse={noop}
        />
      </StorySection>
      <StorySection title='20 characters'>
        <CloseMatchNote
          name='Kids school uniforms'
          onUse={noop}
        />
      </StorySection>
    </StoryScroll>
  ),
}
