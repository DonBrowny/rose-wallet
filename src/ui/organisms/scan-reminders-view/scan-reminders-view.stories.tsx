import { Toast } from '@/ui/molecules/toast/toast'
import { styles as toastStyles } from '@/ui/molecules/toast/toast.styles'
import { formatReminderTime, type ScanReminderRhythm } from '@/utils/reminder/scan-reminder-words'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { NOT_ALLOWED_TOAST, ScanRemindersView } from './scan-reminders-view'

const noop = () => {}
const FRAME_HEIGHT = 760

const meta = {
  title: 'Organisms/ScanRemindersView',
  component: ScanRemindersView,
  args: {
    on: false,
    rhythm: 'after-3-days',
    time: formatReminderTime(21, 0),
    blocked: false,
    smsAccess: true,
    onBack: noop,
    onSwitch: noop,
    onRhythm: noop,
    onTime: noop,
    onOpenAndroidSettings: noop,
    onAllowSms: noop,
  },
  parameters: { controls: { include: ['on', 'rhythm', 'blocked', 'smsAccess'] }, hideFullScreenButton: true },
  argTypes: { rhythm: { control: 'select', options: ['after-3-days', 'every-day'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='scan-reminders-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof ScanRemindersView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide; on one narrower still it fits the screen. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)

/** Turn it on and choose: the choices come with the switch. */
export const Playground: Story = {
  render: function Live(args) {
    const [on, setOn] = useState(args.on)
    const [rhythm, setRhythm] = useState<ScanReminderRhythm>(args.rhythm)
    return (
      <ScanRemindersView
        {...args}
        on={on}
        rhythm={rhythm}
        onSwitch={setOn}
        onRhythm={setRhythm}
      />
    )
  },
}

/** 110: off, as it starts. */
export const Off: Story = {}

/** 112: after Android's “Don’t allow”: the switch is off, and a toast says why. */
export const NotAllowed: Story = {
  render: (args) => (
    <>
      <ScanRemindersView {...args} />
      <Toast
        {...NOT_ALLOWED_TOAST}
        // Where ToastHost puts it, on a screen with no footer.
        style={toastStyles.host(0, FRAME_HEIGHT)}
      />
    </>
  ),
}

/** 113: on, after 3 days without a scan. */
export const AfterThreeDays: Story = { args: { on: true } }

/** 114: on, every day. */
export const EveryDay: Story = { args: { on: true, rhythm: 'every-day' } }

/** 116: Android blocks the notifications. What was chosen stays as it was. */
export const Blocked: Story = { args: { on: true, blocked: true } }

/** 117: without SMS access the switch is disabled, in its place, and the note says why. */
export const NoSmsAccess: Story = { args: { smsAccess: false } }

/** Reminders were on when SMS access went: the switch stays on, greyed. */
export const NoSmsAccessWhileOn: Story = { args: { on: true, smsAccess: false } }

/** 118: the longest state, blocked with Every day chosen, on a phone 360 dp wide. */
export const BlockedEveryDayNarrow: Story = {
  args: { on: true, rhythm: 'every-day', blocked: true },
  decorators: [narrow],
}

const storyStyles = StyleSheet.create({
  frame: {
    height: FRAME_HEIGHT,
    overflow: 'hidden',
  },
  narrow: {
    flex: 1,
    maxWidth: 360,
  },
})
