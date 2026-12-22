import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { ChecklistTask } from './checklist-task'

const noop = () => {}

const meta = {
  title: 'Molecules/ChecklistTask',
  component: ChecklistTask,
  args: { title: 'Review 2 message formats', done: false, progress: '1/2 reviewed', onStart: noop },
} satisfies Meta<typeof ChecklistTask>

export default meta

type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** To do and done, and a title that needs two lines. */
export const States: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='to do'>
        <ChecklistTask {...args} />
      </StorySection>
      <StorySection title='done'>
        <ChecklistTask
          {...args}
          title='Add 2 expenses'
          done
        />
      </StorySection>
      <StorySection title='a long title'>
        <ChecklistTask
          {...args}
          title='Review 2 message formats from the banks that write to you'
        />
      </StorySection>
    </StoryScroll>
  ),
}
