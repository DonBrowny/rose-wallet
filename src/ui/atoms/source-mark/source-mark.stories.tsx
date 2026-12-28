import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { SourceKey } from '@/theme/expense-tokens'
import type { Meta, StoryObj } from '@storybook/react-native'
import { SourceMark } from './source-mark'

const sources: SourceKey[] = ['sms', 'manual', 'statement', 'screenshot']

const meta = {
  title: 'Atoms/SourceMark',
  component: SourceMark,
  args: {
    source: 'sms',
  },
  argTypes: {
    source: { control: 'select', options: sources },
    label: { control: 'text' },
  },
} satisfies Meta<typeof SourceMark>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The sources with their own names: three as on the Atoms board, and the screenshot (#215). */
export const Sources: Story = {
  render: () => (
    <StoryScroll>
      {sources.map((source) => (
        <StorySection
          key={source}
          title={source}
        >
          <SourceMark source={source} />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** In an expense row the mark carries the date (design-handoff/html/screens/04-Home.html). */
export const WithDate: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='sms'>
        <SourceMark
          source='sms'
          label='Today · 9:12 AM'
        />
      </StorySection>
      <StorySection title='manual'>
        <SourceMark
          source='manual'
          label='Yesterday · 8:40 PM'
        />
      </StorySection>
      <StorySection title='statement'>
        <SourceMark
          source='statement'
          label='14 Aug'
        />
      </StorySection>
    </StoryScroll>
  ),
}
