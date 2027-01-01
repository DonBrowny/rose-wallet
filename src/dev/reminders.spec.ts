import { describePlanned, describeTime, TEST_TEXT, testReminders } from './reminders'

const NOW = Date.UTC(2027, 0, 1, 12)

it('plans one reminder some seconds ahead', () => {
  expect(testReminders(NOW, 5, 1)).toEqual([{ at: NOW + 5000, title: 'Test reminder one', text: TEST_TEXT }])
})

it('plans a second one 3 s after the first, so that it takes its place', () => {
  expect(testReminders(NOW, 5, 2).map((reminder) => [reminder.title, reminder.at - NOW])).toEqual([
    ['Test reminder one', 5000],
    ['Test reminder two', 8000],
  ])
})

it('says what is planned, and when nothing is', () => {
  expect(describePlanned(testReminders(NOW, 5, 2))).toBe('Planned: Test reminder one, Test reminder two')
  expect(describePlanned([])).toBe('Planned: nothing')
})

it('says the picked time in 24 hours, whatever the picker showed, and when it was closed', () => {
  expect(describeTime({ hour: 21, minute: 5 })).toBe('Picked 21:05')
  expect(describeTime({ hour: 0, minute: 0 })).toBe('Picked 00:00')
  expect(describeTime(null)).toBe('Picked nothing')
})
