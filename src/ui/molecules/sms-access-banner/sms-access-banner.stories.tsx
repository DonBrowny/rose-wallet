import type { Meta, StoryObj } from '@storybook/react-native'
import { SmsAccessBanner } from './sms-access-banner'

const noop = () => {}

const meta = {
  title: 'Molecules/SmsAccessBanner',
  component: SmsAccessBanner,
  args: { onAllow: noop, onDismiss: noop },
} satisfies Meta<typeof SmsAccessBanner>

export default meta

export const Playground: StoryObj<typeof meta> = {}
