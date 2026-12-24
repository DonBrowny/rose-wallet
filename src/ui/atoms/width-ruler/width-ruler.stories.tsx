import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { WidthRuler } from './width-ruler'

const meta = {
  title: 'Atoms/WidthRuler',
  component: WidthRuler,
  args: { children: null, onWidth: () => {} },
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof WidthRuler>

export default meta

type Story = StoryObj<typeof meta>

function Measured({ amount }: { amount: string }) {
  const [width, setWidth] = useState(0)
  return (
    <View>
      <Text tone='muted'>{`${amount} is ${Math.round(width)} dp wide`}</Text>
      <WidthRuler
        testID='ruler'
        onWidth={setWidth}
      >
        <Text variant='amountLg'>{amount}</Text>
      </WidthRuler>
    </View>
  )
}

/** The ruler itself is never seen: this says what it measures. The widths change with the theme's font. */
export const Playground: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='An amount of the gauge'>
        <Measured amount='38,420' />
        <Measured amount='1,11,11,111' />
      </StorySection>
    </StoryScroll>
  ),
}
