// Dev only: drives modules/rose-reminders for the flows .maestro/screens/reminders-*.yaml (#292). Each button says what
// came back in `reminders-told`. The reminders are made up, and say no amount and no name.
import {
  askToNotify,
  canRemind,
  clearReminders,
  notificationState,
  openNotificationSettings,
  pickTime,
  planReminders,
  plannedReminders,
  wasOpenedByReminder,
} from '@/services/reminders/reminders'
import { forgetLastPlan } from '@/services/reminders/plan-scan-reminders'
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { useState } from 'react'
import { ScrollView } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { describePlanned, describeTime, testReminders } from './reminders'

/**
 * What this screen plans or clears is not what planScanReminders() last sent: it forgets that, so the next plan of the
 * app is sent again.
 */
function forgotten(told: string): string {
  forgetLastPlan()
  return told
}

/** What came last, also after the screen was made again. */
const last = { told: '' }

interface RemindersScreenProps {
  /** Seconds from a tap of Plan to the first reminder. */
  seconds: number
}

export function RemindersScreen({ seconds }: RemindersScreenProps) {
  const [told, setTold] = useState(last.told)

  function show(text: string) {
    Object.assign(last, { told: text })
    setTold(text)
  }

  const buttons = {
    state: ['Read the state', async () => `State: ${await notificationState()}`],
    ask: ['Ask Android', async () => `State: ${await askToNotify()}`],
    settings: ['Open Android’s settings', () => openNotificationSettings().then(() => 'Settings opened')],
    'plan-one': [
      `Plan one in ${seconds} s`,
      () => planReminders(testReminders(Date.now(), seconds, 1)).then(() => forgotten('Planned 1')),
    ],
    'plan-two': [
      `Plan two, in ${seconds} and ${seconds + 3} s`,
      () => planReminders(testReminders(Date.now(), seconds, 2)).then(() => forgotten('Planned 2')),
    ],
    list: ['List what is planned', async () => describePlanned(await plannedReminders())],
    clear: ['Clear', () => clearReminders().then(() => forgotten('Cleared'))],
    opened: [
      'Was Rose opened by its reminder?',
      async () => ((await wasOpenedByReminder()) ? 'Opened by its reminder' : 'Not by a reminder'),
    ],
    pick: ['Pick a time', async () => describeTime(await pickTime({ hour: 21, minute: 0 }))],
  } satisfies Record<string, [string, () => Promise<string>]>

  function start(work: () => Promise<string>) {
    show('')
    work().then(show, (error: Error) => show(`Problem: ${error.message}`))
  }

  return (
    <ScrollView
      style={styles.ground}
      contentContainerStyle={styles.content}
    >
      <Text testID='reminders-can'>{canRemind() ? 'This build can remind' : 'This build cannot remind'}</Text>
      {Object.entries(buttons).map(([name, [label, work]]) => (
        <Button
          key={name}
          testID={`reminders-${name}`}
          label={label}
          kind='secondary'
          onPress={() => start(work)}
        />
      ))}
      <Text testID='reminders-told'>{told}</Text>
    </ScrollView>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  ground: {
    flex: 1,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    gap: theme.spacing.sm,
    paddingTop: rt.insets.top + theme.spacing.md,
    paddingBottom: rt.insets.bottom + theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
}))
