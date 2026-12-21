import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { ScanSummaryCard } from './scan-summary-card'

const meta = {
  title: 'Molecules/ScanSummaryCard',
  component: ScanSummaryCard,
  args: { messages: 1284, formats: 7, lastScanned: '18 Aug, 6:02 AM' },
} satisfies Meta<typeof ScanSummaryCard>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Scanned, scanning, never scanned, and one message in one format. */
export const States: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='Scanned'>
        <ScanSummaryCard {...args} />
      </StorySection>
      <StorySection title='Scanning'>
        <ScanSummaryCard
          {...args}
          scanning
        />
      </StorySection>
      <StorySection title='Never scanned'>
        <ScanSummaryCard
          {...args}
          lastScanned={undefined}
        />
      </StorySection>
      <StorySection title='One of each'>
        <ScanSummaryCard
          {...args}
          messages={1}
          formats={1}
        />
      </StorySection>
    </StoryScroll>
  ),
}
