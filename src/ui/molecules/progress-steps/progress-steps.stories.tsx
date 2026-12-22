import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { ProgressSteps } from './progress-steps'

const STEPS = [
  { label: 'Reading statement' },
  { label: 'Checking for duplicates', detail: 'Comparing the statement with the transactions Rose already has…' },
  { label: 'Importing' },
]

const meta = {
  title: 'Molecules/ProgressSteps',
  component: ProgressSteps,
  args: { steps: STEPS, current: 1, animate: false },
  argTypes: { current: { control: { type: 'number', min: 0, max: 3 } } },
} satisfies Meta<typeof ProgressSteps>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. Import working (29). */
export const Playground: Story = {}

/** Each step running in turn, then all done. The ring is held still. */
export const Steps: Story = {
  render: () => (
    <StoryScroll>
      {[0, 1, 2, 3].map((current) => (
        <StorySection
          key={current}
          title={current < 3 ? `Step ${current + 1} running` : 'All done'}
        >
          <ProgressSteps
            steps={STEPS}
            current={current}
            animate={false}
          />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}
