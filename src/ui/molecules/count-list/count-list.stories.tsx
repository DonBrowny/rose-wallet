import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { CountList } from './count-list'

const meta = {
  title: 'Molecules/CountList',
  component: CountList,
  args: {
    rows: [
      { label: 'New', value: 29, tone: 'brand' },
      { label: 'Already in Rose', value: 10, tone: 'neutral' },
      { label: 'Possible duplicates to review', value: 2, tone: 'warning' },
    ],
  },
  argTypes: { rows: { control: 'object' } },
} satisfies Meta<typeof CountList>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. Before importing (20). */
export const Playground: Story = {}

/** Two rows (Statement imported, 38) and large numbers. */
export const Variants: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Two rows'>
        <CountList
          rows={[
            { label: 'Added', value: 30, tone: 'brand' },
            { label: 'Already in Rose', value: 11, tone: 'neutral' },
          ]}
        />
      </StorySection>
      <StorySection title='Large numbers'>
        <CountList
          rows={[
            { label: 'New', value: 12480, tone: 'brand' },
            { label: 'Already in Rose', value: 3201, tone: 'neutral' },
            { label: 'Possible duplicates to review', value: 0, tone: 'neutral' },
          ]}
        />
      </StorySection>
    </StoryScroll>
  ),
}
