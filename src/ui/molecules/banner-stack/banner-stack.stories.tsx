import type { Meta, StoryObj } from '@storybook/react-native'
import { CircleAlert, MessageSquareText } from 'lucide-react-native'
import { View } from 'react-native'
import { Banner } from '../banner/banner'
import { SmsAccessBanner } from '../sms-access-banner/sms-access-banner'
import { BannerStack, type StackedBanner } from './banner-stack'

const noop = () => {}

const SMS: StackedBanner = {
  key: 'sms',
  tone: 'info',
  draw: (moreNotices) => (
    <SmsAccessBanner
      testID='sms'
      moreNotices={moreNotices}
      onAllow={noop}
      onDismiss={noop}
    />
  ),
}

const REVIEW: StackedBanner = {
  key: 'review',
  tone: 'info',
  draw: (moreNotices) => (
    <Banner
      icon={MessageSquareText}
      title='3 messages read on-device'
      text='Review before they join your ledger'
      moreNotices={moreNotices}
      onPress={noop}
    />
  ),
}

const OVER: StackedBanner = {
  key: 'over',
  tone: 'danger',
  draw: (moreNotices) => (
    <Banner
      tone='danger'
      icon={CircleAlert}
      title='August’s budget is used up'
      text='₹4,300 over, with 14 days left'
      actionLabel='Adjust'
      moreNotices={moreNotices}
      onPress={noop}
    />
  ),
}

const meta = {
  title: 'Molecules/BannerStack',
  component: BannerStack,
  args: { testID: 'banners', banners: [SMS, REVIEW, OVER] },
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof BannerStack>

export default meta

type Story = StoryObj<typeof meta>

/** Three, one more than Home has. */
export const Playground: Story = {}

/** The month is within budget. */
export const SmsAndReview: Story = { args: { banners: [SMS, REVIEW] } }

/** Nothing waits for review. */
export const SmsAndOver: Story = { args: { banners: [SMS, OVER] } }

/** SMS access is back, or its banner was put off. */
export const ReviewAndOver: Story = { args: { banners: [REVIEW, OVER] } }

/** One alone looks as it does without the stack. */
export const One: Story = { args: { banners: [OVER] } }

/** As wide as on a 360 dp screen. */
export const Narrow: Story = {
  decorators: [
    (Story) => (
      <View style={{ width: 320 }}>
        <Story />
      </View>
    ),
  ],
}
