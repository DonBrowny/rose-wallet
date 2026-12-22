import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { OnboardingPage } from './onboarding-page'

const LINES = Array.from({ length: 30 }, (_, index) => `Line ${index + 1}`)

interface PageStoryProps {
  step: number
  /** Content taller than the screen. */
  long?: boolean
}

// The page with sample content and a button. Its args are plain values: Storybook cannot take elements as args.
function PageStory({ step, long = false }: PageStoryProps) {
  return (
    <OnboardingPage
      step={step}
      footer={
        <Button
          label='Continue'
          fullWidth
        />
      }
    >
      {long ? (
        LINES.map((line) => <Text key={line}>{line}</Text>)
      ) : (
        <Text variant='headingLg'>A step of onboarding</Text>
      )}
    </OnboardingPage>
  )
}

const meta = {
  title: 'Organisms/OnboardingPage',
  component: PageStory,
  args: { step: 2, long: false },
  argTypes: { step: { control: { type: 'number', min: 0, max: 3, step: 1 } } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View style={storyStyles.frame}>
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof PageStory>

export default meta

type Story = StoryObj<typeof meta>

/** Change the step in the controls panel. */
export const Playground: Story = {}

/** Content taller than the screen scrolls; the button stays at the foot. */
export const LongContent: Story = { args: { step: 3, long: true } }

const storyStyles = StyleSheet.create({
  frame: {
    height: 780,
  },
})
