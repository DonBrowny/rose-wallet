import { CREDIT, DERIVED, LONG, NOW } from '@/gallery/sample-formats'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { SampleMessageCard } from './sample-message-card'

const [YESTERDAY, OLDER] = DERIVED.latest

const meta = {
  title: 'Molecules/SampleMessageCard',
  component: SampleMessageCard,
  args: { message: YESTERDAY, template: DERIVED.template, now: NOW },
} satisfies Meta<typeof SampleMessageCard>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Read, read without a merchant, not readable, and long values at 320 dp. */
export const States: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='Read'>
        <SampleMessageCard
          {...args}
          message={OLDER}
        />
      </StorySection>
      <StorySection title='No merchant'>
        <SampleMessageCard
          {...args}
          message={{ ...OLDER, merchant: undefined }}
          template={DERIVED.template.replace('<MERCHANT>', 'NYKAA RETAIL')}
        />
      </StorySection>
      <StorySection title='The format can’t read it'>
        <SampleMessageCard
          {...args}
          message={{ ...OLDER, amount: undefined, merchant: undefined }}
          template={CREDIT.template}
        />
      </StorySection>
      <StorySection title='Long, 320 dp'>
        <View style={storyStyles.narrow}>
          <SampleMessageCard
            {...args}
            message={LONG.latest[0]}
            template={LONG.template}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create(() => ({
  narrow: {
    width: 320,
  },
}))
