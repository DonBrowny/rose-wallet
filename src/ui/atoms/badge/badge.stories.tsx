import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { Badge } from './badge'
import type { BadgeTone } from './badge.styles'

const meta = {
  title: 'Atoms/Badge',
  component: Badge,
  args: {
    label: '3 to review',
    tone: 'selected',
  },
  argTypes: {
    tone: { control: 'select', options: ['neutral', 'selected', 'positive', 'warning', 'danger'] },
  },
} satisfies Meta<typeof Badge>

export default meta

type Story = StoryObj<typeof meta>

// The wording the board and the screens give each tone.
const examples: [BadgeTone, string][] = [
  ['neutral', 'Draft'],
  ['selected', '3 to review'],
  ['positive', 'On'],
  ['warning', 'Off'],
  ['danger', 'Over budget'],
]

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Every tone, one per row, and side by side as on the board. */
export const Tones: Story = {
  render: () => (
    <StoryScroll>
      {examples.map(([tone, label]) => (
        <StorySection
          key={tone}
          title={tone}
        >
          <Badge
            tone={tone}
            label={label}
          />
        </StorySection>
      ))}
      <StorySection title='side by side'>
        <StoryRow>
          {examples.map(([tone, label]) => (
            <Badge
              key={tone}
              tone={tone}
              label={label}
            />
          ))}
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}

export const Neutral: Story = { args: { tone: 'neutral', label: 'Draft' } }
export const Selected: Story = { args: { tone: 'selected', label: '3 to review' } }
export const Positive: Story = { args: { tone: 'positive', label: 'On' } }
export const Warning: Story = { args: { tone: 'warning', label: 'Off' } }
export const Danger: Story = { args: { tone: 'danger', label: 'Over budget' } }
