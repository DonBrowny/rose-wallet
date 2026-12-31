import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { REMINDER_PROMISE } from './scan-reminders-view'
import * as stories from './scan-reminders-view.stories'

const {
  Playground,
  Off,
  NotAllowed,
  AfterThreeDays,
  EveryDay,
  Blocked,
  NoSmsAccess,
  NoSmsAccessWhileOn,
  BlockedEveryDayNarrow,
} = composeStories(stories)

const NBSP = '\u00A0'
const SWITCH = 'Remind me to scan, A notification, around the time you choose'
const AFTER_3_DAYS = 'After 3 days without a scan, One reminder, then Rose waits for your next scan'
const EVERY_DAY = 'Every day, Not on a day you have scanned. Stops after two weeks if you don’t open Rose.'
const TIME = `Time of day, Around 9:00${NBSP}PM`

const names = () => talkBackStops(screen.container).map(({ name }) => name)
const choices = () => screen.queryByTestId('scan-reminders-when')

describe('ScanRemindersView', () => {
  it('is off at first: one switch, and what a reminder is', async () => {
    await render(<Off />)

    expect(names()).toEqual(['Back', 'Scan reminders', SWITCH, REMINDER_PROMISE])
    expect(screen.getByRole('switch', { name: SWITCH }).props.accessibilityState).toMatchObject({
      checked: false,
      disabled: false,
    })
    expect(choices()).toBeNull()
    expect(screen.queryByTestId('scan-reminders-time')).toBeNull()
  })

  it('shows When and Time of day while it is on, in TalkBack’s order', async () => {
    await render(<AfterThreeDays />)

    expect(names()).toEqual(['Back', 'Scan reminders', SWITCH, AFTER_3_DAYS, EVERY_DAY, TIME, REMINDER_PROMISE])
    // The two rhythms are a radio group named When; the label over it is not read a second time.
    expect(choices()?.props).toMatchObject({ accessibilityRole: 'radiogroup', accessibilityLabel: 'When' })
    expect(screen.getByRole('radio', { name: AFTER_3_DAYS }).props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByRole('radio', { name: EVERY_DAY }).props.accessibilityState).toEqual({ checked: false })
  })

  it('marks Every day when it is chosen', async () => {
    await render(<EveryDay />)

    expect(screen.getByRole('radio', { name: EVERY_DAY }).props.accessibilityState).toEqual({ checked: true })
  })

  it('brings the choices with the switch, and takes them away with it', async () => {
    await render(<Playground />)

    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }))
    expect(choices()).toBeTruthy()
    await fireEvent.press(screen.getByRole('radio', { name: EVERY_DAY }))
    expect(screen.getByRole('radio', { name: EVERY_DAY }).props.accessibilityState).toEqual({ checked: true })

    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }))
    expect(choices()).toBeNull()
  })

  it('calls the handler of each part', async () => {
    const onSwitch = jest.fn()
    const onRhythm = jest.fn()
    const onTime = jest.fn()
    const onBack = jest.fn()
    await render(
      <AfterThreeDays
        onSwitch={onSwitch}
        onRhythm={onRhythm}
        onTime={onTime}
        onBack={onBack}
      />
    )

    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }))
    await fireEvent.press(screen.getByRole('radio', { name: EVERY_DAY }))
    await fireEvent.press(screen.getByRole('button', { name: TIME }))
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(onSwitch.mock.calls).toEqual([[false]])
    expect(onRhythm.mock.calls).toEqual([['every-day']])
    expect(onTime).toHaveBeenCalledTimes(1)
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('says above the switch that Android blocks the notifications, and keeps what was chosen', async () => {
    const onOpenAndroidSettings = jest.fn()
    await render(<Blocked onOpenAndroidSettings={onOpenAndroidSettings} />)

    expect(names()).toEqual([
      'Back',
      'Scan reminders',
      'Notifications are off for Rose, Allow them in Android settings to get reminders.',
      'Open Android settings',
      SWITCH,
      AFTER_3_DAYS,
      EVERY_DAY,
      TIME,
      REMINDER_PROMISE,
    ])
    expect(screen.getByRole('switch', { name: SWITCH }).props.accessibilityState).toMatchObject({ checked: true })
    await fireEvent.press(screen.getByTestId('scan-reminders-blocked-open'))
    expect(onOpenAndroidSettings).toHaveBeenCalledTimes(1)
  })

  it('disables the switch in its place without SMS access, and the link to allow it is the next stop', async () => {
    const onSwitch = jest.fn()
    const onAllowSms = jest.fn()
    await render(
      <NoSmsAccess
        onSwitch={onSwitch}
        onAllowSms={onAllowSms}
      />
    )

    expect(names()).toEqual([
      'Back',
      'Scan reminders',
      SWITCH,
      'Rose isn’t reading your bank SMS, so no reminder is sent. Allow SMS access',
    ])
    expect(screen.getByRole('switch', { name: SWITCH }).props.accessibilityState).toMatchObject({ disabled: true })
    expect(screen.queryByTestId('scan-reminders-promise')).toBeNull()

    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }))
    expect(onSwitch).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('link'))
    expect(onAllowSms).toHaveBeenCalledTimes(1)
  })

  it('keeps a switch that was on, greyed, without the choices or the notice of blocked notifications', async () => {
    await render(<NoSmsAccessWhileOn blocked />)

    expect(screen.getByRole('switch', { name: SWITCH }).props.accessibilityState).toEqual({
      checked: true,
      disabled: true,
    })
    expect(choices()).toBeNull()
    expect(screen.queryByTestId('scan-reminders-blocked')).toBeNull()
  })

  it('shows the toast after “Don’t allow”, with the switch off', async () => {
    await render(<NotAllowed />)

    expect(screen.getByText('Notifications weren’t allowed, so reminders stay off.')).toBeTruthy()
    expect(screen.getByRole('switch', { name: SWITCH }).props.accessibilityState).toMatchObject({ checked: false })
  })

  it('never breaks the time from its AM or PM', async () => {
    await render(<AfterThreeDays />)

    expect(screen.getByText(`Around 9:00${NBSP}PM`)).toBeTruthy()
  })

  it('renders the longest state 360 dp wide', async () => {
    await render(<BlockedEveryDayNarrow />)

    expect(screen.getByTestId('scan-reminders-blocked')).toBeTruthy()
    expect(screen.getByRole('radio', { name: EVERY_DAY }).props.accessibilityState).toEqual({ checked: true })
  })
})
