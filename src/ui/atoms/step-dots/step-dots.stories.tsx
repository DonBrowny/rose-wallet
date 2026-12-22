import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { StepDots } from './step-dots'

const meta = {
  title: 'Atoms/StepDots',
  component: StepDots,
  args: {
    total: 3,
    step: 2,
    label: 'Step 2 of 3 · Columns',
    width: 120,
  },
  argTypes: {
    total: { control: { type: 'number', min: 1, max: 6, step: 1 } },
    step: { control: { type: 'number', min: 0, max: 6, step: 1 } },
    label: { control: 'text' },
    width: { control: 'number' },
  },
} satisfies Meta<typeof StepDots>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Bars only, as on the Atoms board: 2 of 4 done, 200 wide. */
export const Dots: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='2 of 4'>
        <StepDots
          total={4}
          step={2}
          width={200}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** The template builder's step indicator, 120 wide, at each of its three steps. */
export const Indicator: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Step 1'>
        <StepDots
          total={3}
          step={1}
          label='Step 1 of 3 · Header row'
          width={120}
        />
      </StorySection>
      <StorySection title='Step 2'>
        <StepDots
          total={3}
          step={2}
          label='Step 2 of 3 · Columns'
          width={120}
        />
      </StorySection>
      <StorySection title='Step 3'>
        <StepDots
          total={3}
          step={3}
          label='Step 3 of 3 · Check and name'
          width={120}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** Onboarding's bars (01 to 03): thin, 2 high, at each of its three steps. */
export const Thin: Story = {
  render: () => (
    <StoryScroll>
      {[1, 2, 3].map((step) => (
        <StorySection
          key={step}
          title={`${step} of 3`}
        >
          <StepDots
            total={3}
            step={step}
            size='thin'
            width={300}
          />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}
