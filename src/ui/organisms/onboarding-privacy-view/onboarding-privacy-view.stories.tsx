import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { OnboardingPrivacyView } from './onboarding-privacy-view'

const meta = {
  title: 'Organisms/OnboardingPrivacyView',
  component: OnboardingPrivacyView,
  args: { smsNote: true, starting: false, onStart: () => {} },
  parameters: { controls: { include: ['smsNote', 'starting'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='onboarding-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof OnboardingPrivacyView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** A new install: SMS access not allowed yet, so a line says Android may ask for it next (01). */
export const AsksForSms: Story = {}

/** SMS access already allowed (onboarding shown again from Settings): no line about it. */
export const SmsAllowed: Story = { args: { smsNote: false } }

/** The SMS prompt is open: the button is off. */
export const Starting: Story = { args: { starting: true } }

/** On a phone 360 dp wide. */
export const Narrow: Story = { decorators: [narrow] }

const storyStyles = StyleSheet.create({
  frame: {
    height: 780,
  },
  narrow: {
    flex: 1,
    width: 360,
  },
})
