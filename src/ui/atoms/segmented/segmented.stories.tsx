import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { GalleryVerticalEnd, List } from 'lucide-react-native'
import { useState } from 'react'
import { Segmented, type SegmentedOption } from './segmented'

type ReviewView = 'card' | 'list'

// The view switch of the SMS review screens (13-SMS-review, 14-SMS-review-list).
const viewOptions: SegmentedOption<ReviewView>[] = [
  { value: 'card', icon: GalleryVerticalEnd, accessibilityLabel: 'Card view' },
  { value: 'list', icon: List, accessibilityLabel: 'List view' },
]

interface ViewSwitchProps {
  value: ReviewView
}

// A switch that changes when tapped, so every story can be tried.
function ViewSwitch({ value: initialValue }: ViewSwitchProps) {
  const [value, setValue] = useState(initialValue)

  return (
    <Segmented
      options={viewOptions}
      value={value}
      onChange={setValue}
      accessibilityLabel='View'
    />
  )
}

const meta = {
  title: 'Atoms/Segmented',
  component: Segmented<ReviewView>,
  args: {
    options: viewOptions,
    value: 'card',
    onChange: () => {},
    accessibilityLabel: 'View',
  },
  argTypes: {
    value: { control: 'select', options: ['card', 'list'] },
  },
  render: ({ value }) => (
    <ViewSwitch
      key={value}
      value={value}
    />
  ),
} satisfies Meta<typeof Segmented<ReviewView>>

export default meta

type Story = StoryObj<typeof meta>

/** Change the selected option in the controls panel, or tap an option. */
export const Playground: Story = {}

/** Each option selected, side by side. */
export const Selected: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='card view · list view'>
        <StoryRow>
          <ViewSwitch value='card' />
          <ViewSwitch value='list' />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}
