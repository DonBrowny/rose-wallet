import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { ActionPair } from './action-pair'

const meta = {
  title: 'Molecules/ActionPair',
  component: ActionPair,
  args: {
    primary: { label: 'Save budget' },
    secondary: { label: 'Cancel' },
  },
} satisfies Meta<typeof ActionPair>

export default meta

type Story = StoryObj<typeof meta>

/** Change the labels in the controls panel. Tap a button to count presses. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [presses, setPresses] = useState(0)
    const count = presses ? ` · ${presses}` : ''

    return (
      <ActionPair
        primary={{ ...args.primary, label: `${args.primary.label}${count}`, onPress: () => setPresses((n) => n + 1) }}
        secondary={args.secondary}
      />
    )
  },
}

/** The pairs the screens use: a sheet, a destructive dialog, a footer with one button. */
export const Pairs: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='cancel · primary (06)'>
        <ActionPair
          secondary={{ label: 'Cancel' }}
          primary={{ label: 'Save budget' }}
        />
      </StorySection>
      <StorySection title='cancel · destructive (61)'>
        <ActionPair
          secondary={{ label: 'Cancel' }}
          primary={{ label: 'Delete', kind: 'destructive' }}
        />
      </StorySection>
      <StorySection title='one button'>
        <ActionPair primary={{ label: 'Save and import' }} />
      </StorySection>
      <StorySection title='primary disabled'>
        <ActionPair
          secondary={{ label: 'Back' }}
          primary={{ label: 'Next', disabled: true }}
        />
      </StorySection>
    </StoryScroll>
  ),
}
