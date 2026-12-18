import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { SectionLabel } from './section-label'

function noop() {}

const meta = {
  title: 'Molecules/SectionLabel',
  component: SectionLabel,
  args: {
    title: 'Recent',
    actionLabel: 'See all 34',
    onAction: noop,
  },
  argTypes: {
    title: { control: 'text' },
    actionLabel: { control: 'text' },
    onAction: { control: false },
  },
} satisfies Meta<typeof SectionLabel>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** With and without an action, as on Home and History. */
export const Variants: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='With an action'>
        <SectionLabel
          title='Recent'
          actionLabel='See all 34'
          onAction={noop}
        />
        <SectionLabel
          title='Top categories'
          actionLabel='All'
          onAction={noop}
        />
      </StorySection>
      <StorySection title='Label only'>
        <SectionLabel title='Month by month' />
      </StorySection>
      <StorySection title='Long label'>
        <SectionLabel
          title='Added from SMS · needs a category'
          actionLabel='Review all'
          onAction={noop}
        />
      </StorySection>
    </StoryScroll>
  ),
}
