import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { RadioList } from './radio-list'

const OPTIONS = [
  { value: '7', label: 'HDFC savings account mine', detail: 'Your copy · replaces the built-in one' },
  { value: 'hdfc-savings', label: 'HDFC savings account', detail: 'Built in' },
  { value: 'hdfc-credit-card', label: 'HDFC credit card', detail: 'Built in' },
]

function Interactive() {
  const [value, setValue] = useState<string | null>('7')
  return (
    <RadioList
      options={OPTIONS}
      value={value}
      onChange={setValue}
      accessibilityLabel='Template'
    />
  )
}

const meta = {
  title: 'Molecules/RadioList',
  component: RadioList,
  args: { options: OPTIONS, value: '7', onChange: () => {}, accessibilityLabel: 'Template' },
} satisfies Meta<typeof RadioList>

export default meta

type Story = StoryObj<typeof meta>

/** Tap an option. Which statement is this? (33). */
export const Playground: Story = { render: () => <Interactive /> }

/** Nothing chosen, the second chosen, and a long label. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Nothing chosen'>
        <RadioList
          options={OPTIONS}
          value={null}
          onChange={() => {}}
          accessibilityLabel='Template'
        />
      </StorySection>
      <StorySection title='Long label, no detail'>
        <RadioList
          options={[
            { value: 'a', label: 'State Bank of India joint savings account with a very long name' },
            { value: 'b', label: 'SBI savings' },
          ]}
          value='a'
          onChange={() => {}}
          accessibilityLabel='Template'
        />
      </StorySection>
    </StoryScroll>
  ),
}
