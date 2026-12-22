import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { NeedsChecklist, type NeedsChecklistItem } from './needs-checklist'

const MISSING_CREDIT: NeedsChecklistItem[] = [
  { key: 'date', label: 'Date', detail: 'Posting Date', done: true },
  { key: 'description', label: 'Description', detail: 'Particulars', done: true },
  { key: 'money', label: 'Money in and out', detail: 'mark Credit, or one Amount', done: false },
]

const meta = {
  title: 'Molecules/NeedsChecklist',
  component: NeedsChecklist,
  args: { items: MISSING_CREDIT },
} satisfies Meta<typeof NeedsChecklist>

export default meta

type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** Nothing marked, all done, the date format still to pick, and long column names. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Nothing marked'>
        <NeedsChecklist
          items={[
            { key: 'date', label: 'Date', detail: 'mark a column', done: false },
            { key: 'description', label: 'Description', detail: 'mark a column', done: false },
            { key: 'money', label: 'Money in and out', detail: 'mark Debit and Credit, or one Amount', done: false },
          ]}
        />
      </StorySection>
      <StorySection title='Date format to pick'>
        <NeedsChecklist
          items={[
            { key: 'date', label: 'Date', detail: 'Posting Date · pick the format below', done: false },
            { key: 'description', label: 'Description', detail: 'Particulars', done: true },
            { key: 'money', label: 'Money in and out', detail: 'Dr Amount · Cr Amount', done: true },
          ]}
        />
      </StorySection>
      <StorySection title='All done, long names'>
        <NeedsChecklist
          items={[
            { key: 'date', label: 'Date', detail: 'Transaction posting date (as per books)', done: true },
            { key: 'description', label: 'Description', detail: 'Transaction remarks and narration', done: true },
            { key: 'money', label: 'Money in and out', detail: 'Amount in INR · ends with Cr.', done: true },
          ]}
        />
      </StorySection>
    </StoryScroll>
  ),
}
