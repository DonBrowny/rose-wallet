import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { InfoNote } from '@/ui/molecules/info-note/info-note'
import { Notice } from '@/ui/molecules/notice/notice'
import { RadioList, type RadioOption } from '@/ui/molecules/radio-list/radio-list'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import { SettingsRow } from '@/ui/molecules/settings-row/settings-row'
import { ToastRoom } from '@/ui/molecules/toast/toast-room'
import { ToggleRow } from '@/ui/molecules/toggle-row/toggle-row'
import { aroundTime, type ScanReminderRhythm } from '@/utils/reminder/scan-reminder-words'
import { BellOff, Clock, Info } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { styles } from './scan-reminders-view.styles'

export interface ScanRemindersViewProps {
  /** The switch. Off until the user turns it on. */
  on: boolean
  /** Which reminders, while it is on. */
  rhythm: ScanReminderRhythm
  /** The time of day, from formatReminderTime(): "9:00 PM". */
  time: string
  /** Android blocks Rose's notifications (116): a notice says so, and what was chosen stays as it was. */
  blocked?: boolean
  /** Whether Rose may read SMS. Without it no reminder is sent, and the switch can't be changed (117). */
  smsAccess?: boolean
  onBack: () => void
  /** A tap on the switch, with the value it asks for. */
  onSwitch: (on: boolean) => void
  onRhythm: (rhythm: ScanReminderRhythm) => void
  /** Time of day: Android's time picker. */
  onTime: () => void
  /** The notice's button, while Android blocks the notifications. */
  onOpenAndroidSettings: () => void
  /** The note's link, without SMS access: what the SMS access row in Settings does. */
  onAllowSms: () => void
}

/** What the toast says after "Don’t allow" (112), for showToast(). The switch stays off. */
export const NOT_ALLOWED_TOAST = { message: 'Notifications weren’t allowed, so reminders stay off.', icon: BellOff }

export const REMINDER_PROMISE =
  'A reminder never shows an amount or a shop. Rose reads your bank messages only when you ask: a tap on the reminder starts the scan. After the phone restarts, reminders wait until you open Rose.'

const RHYTHMS: RadioOption<ScanReminderRhythm>[] = [
  {
    value: 'after-3-days',
    label: 'After 3 days without a scan',
    detail: 'One reminder, then Rose waits for your next scan',
  },
  {
    value: 'every-day',
    label: 'Every day',
    detail: 'Not on a day you have scanned. Stops after two weeks if you don’t open Rose.',
  },
]

/**
 * Settings › Scan reminders (110 to 118): a switch and, while it is on, the two rhythms and the time of day. The choices
 * show with the switch, without movement. Android's question and its time picker are Android's own, over this screen.
 */
export function ScanRemindersView({
  on,
  rhythm,
  time,
  blocked = false,
  smsAccess = true,
  onBack,
  onSwitch,
  onRhythm,
  onTime,
  onOpenAndroidSettings,
  onAllowSms,
}: ScanRemindersViewProps) {
  return (
    <View style={styles.container}>
      <AppBar
        title='Scan reminders'
        onBack={onBack}
      />
      <ScrollView
        testID='scan-reminders'
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* Without SMS access that is what stands in the way, and the note under the switch says it. */}
        {blocked && smsAccess ? (
          <Notice
            testID='scan-reminders-blocked'
            icon={BellOff}
            title='Notifications are off for Rose'
            text='Allow them in Android settings to get reminders.'
            actions={[
              {
                label: 'Open Android settings',
                onPress: onOpenAndroidSettings,
                testID: 'scan-reminders-blocked-open',
              },
            ]}
            style={styles.notice}
          />
        ) : null}
        <ToggleRow
          testID='scan-reminders-switch'
          label='Remind me to scan'
          description='A notification, around the time you choose'
          value={on}
          onValueChange={onSwitch}
          disabled={!smsAccess}
        />
        {on && smsAccess ? (
          <>
            {/* The radio group says "When" itself: TalkBack would read it twice. */}
            <View importantForAccessibility='no-hide-descendants'>
              <SectionLabel
                title='When'
                style={styles.when}
              />
            </View>
            <RadioList
              testID='scan-reminders-when'
              options={RHYTHMS}
              value={rhythm}
              onChange={onRhythm}
              accessibilityLabel='When'
            />
            <SettingsRow
              testID='scan-reminders-time'
              framed
              icon={Clock}
              title='Time of day'
              subtitle={aroundTime(time)}
              onPress={onTime}
              style={styles.time}
            />
          </>
        ) : null}
        {smsAccess ? (
          <InfoNote
            testID='scan-reminders-promise'
            icon={Info}
            text={REMINDER_PROMISE}
            style={styles.note}
          />
        ) : (
          <InfoNote
            testID='scan-reminders-no-sms'
            icon={Info}
            text='Rose isn’t reading your bank SMS, so no reminder is sent.'
            linkLabel='Allow SMS access'
            onLinkPress={onAllowSms}
            style={styles.note}
          />
        )}
        <ToastRoom />
      </ScrollView>
    </View>
  )
}
