import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { PaceState } from '@/theme/pace'
import type { Meta, StoryObj } from '@storybook/react-native'
import { PacePill } from './pace-pill'

const meta = {
  title: 'Atoms/PacePill',
  component: PacePill,
  args: {
    state: 'under',
    label: '₹5,939 under pace',
  },
  argTypes: {
    state: { control: 'select', options: ['fresh', 'under', 'on', 'ahead', 'over'] },
  },
} satisfies Meta<typeof PacePill>

export default meta

type Story = StoryObj<typeof meta>

// The wording of the screens (design-handoff/html/screens/21-Hero-states.html and the home screens).
const PACE_LABELS: Record<PaceState, string> = {
  fresh: 'Fresh month · 30 days to go',
  under: '₹5,939 under pace',
  on: 'On pace for the month',
  ahead: '₹3,581 ahead of pace',
  over: '₹4,300 over budget',
}

const states = Object.keys(PACE_LABELS) as PaceState[]

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The five states of the pace model, in the order a month can pass through them. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      {states.map((state) => (
        <StorySection
          key={state}
          title={state}
        >
          <PacePill
            state={state}
            label={PACE_LABELS[state]}
          />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

export const Fresh: Story = { args: { state: 'fresh', label: PACE_LABELS.fresh } }
export const Under: Story = { args: { state: 'under', label: PACE_LABELS.under } }
export const On: Story = { args: { state: 'on', label: PACE_LABELS.on } }
export const Ahead: Story = { args: { state: 'ahead', label: PACE_LABELS.ahead } }
export const Over: Story = { args: { state: 'over', label: PACE_LABELS.over } }
