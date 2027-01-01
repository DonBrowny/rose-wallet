import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { Spinner } from './spinner'

const meta = {
  title: 'Atoms/Spinner',
  component: Spinner,
} satisfies Meta<typeof Spinner>

export default meta

type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** Held still. */
export const Sizes: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='m, l'>
        <StoryRow>
          <Spinner animate={false} />
          <Spinner
            size='l'
            animate={false}
          />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}
