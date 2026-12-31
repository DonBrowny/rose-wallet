import { SYSTEM, themeChoices } from '@/theme/themes'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Surface } from '@/ui/atoms/surface/surface'
import { SettingsRow } from '@/ui/molecules/settings-row/settings-row'
import { formatReminderTime, scanReminderRow, type ScanReminderRowState } from '@/utils/reminder/scan-reminder-words'
import { Bell } from 'lucide-react-native'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { SettingsView } from './settings-view'

const noop = () => {}

const meta = {
  title: 'Organisms/SettingsView',
  component: SettingsView,
  // The values of 12-Settings.
  args: {
    theme: 'light',
    budget: 60000,
    homeStripCount: 4,
    formatsToReview: 3,
    smsAccess: true,
    pastImports: 4,
    receiptCount: 14,
    version: '1.3.0',
    resetOpen: false,
    onBack: noop,
    onTheme: noop,
    onBudget: noop,
    onCategories: noop,
    onMerchants: noop,
    onReceipts: noop,
    onMessageFormats: noop,
    onSmsAccess: noop,
    onImport: noop,
    onTemplates: noop,
    onPastImports: noop,
    onOnboarding: noop,
    onTour: noop,
    onAbout: noop,
    onReset: noop,
    onCloseReset: noop,
    onConfirmReset: noop,
  },
  argTypes: { theme: { control: 'select', options: themeChoices } },
  parameters: {
    controls: {
      include: [
        'theme',
        'budget',
        'homeStripCount',
        'formatsToReview',
        'smsAccess',
        'pastImports',
        'receiptCount',
        'version',
        'resetOpen',
      ],
    },
  },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='settings-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof SettingsView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)

/** At most 360 dp wide: as narrow, and on a phone that is narrower still it fits the screen. */
const upTo360: Decorator = (Story) => (
  <View style={storyStyles.upTo360}>
    <Story />
  </View>
)

/** The whole list laid out at once, and the frame showing its end: Help, Privacy and the Danger zone. */
const lowerHalf: Decorator = (Story) => (
  <View style={storyStyles.lower}>
    <Story />
  </View>
)

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** SMS access on, three formats to review (12). */
export const SmsOn: Story = {}

/** Dark chosen, and Extra dark: the mark is the setting's, whatever theme the gallery is in. */
export const DarkChosen: Story = { args: { theme: 'dark' } }
export const ExtraDarkChosen: Story = { args: { theme: 'extraDark' } }

/** System, the default. */
export const SystemChosen: Story = { args: { theme: SYSTEM } }

/** SMS access off (22). */
export const SmsOff: Story = { args: { smsAccess: false } }

/** The end of the list: Help, the privacy note and the Danger zone. */
export const End: Story = { decorators: [lowerHalf] }

/** Before the counts and SMS access are known: the rows without them. */
export const Loading: Story = {
  args: {
    homeStripCount: undefined,
    formatsToReview: undefined,
    smsAccess: undefined,
    pastImports: undefined,
    receiptCount: undefined,
  },
}

/** A new user: no budget, nothing to review, nothing imported, no receipt. */
export const NothingYet: Story = { args: { budget: undefined, formatsToReview: 0, pastImports: 0, receiptCount: 0 } }

/** One import, and large numbers on a phone 360 dp wide. */
export const LargeNarrow: Story = {
  args: { budget: 99999999, formatsToReview: 128, pastImports: 1, smsAccess: false },
  decorators: [narrow],
}

/** No receipt is kept yet, and one is (98). */
export const NoReceiptsYet: Story = { args: { receiptCount: 0 } }

export const OneReceipt: Story = { args: { receiptCount: 1 } }

/** Many receipts, on a phone 360 dp wide. */
export const ManyReceiptsNarrow: Story = {
  args: { receiptCount: 1204 },
  decorators: [narrow],
}

const TIME = formatReminderTime(21, 0)

/**
 * 107: Scan reminders, a third row under Messages, off. The list is scrolled to Messages, as in the picture: the frame
 * shows it from the Spending group on.
 */
export const ScanReminders: Story = {
  args: { scanReminders: { state: 'off', time: TIME, onPress: noop } },
  decorators: [
    (Story) => (
      <View style={storyStyles.messages}>
        <Story />
      </View>
    ),
  ],
}

const ROW_STATES: [string, ScanReminderRowState][] = [
  ['Off', 'off'],
  ['On, after 3 days', 'after-3-days'],
  ['On, every day', 'every-day'],
  ['Blocked by Android', 'blocked'],
  ['On, without SMS access', 'paused'],
]

function RowStates() {
  return (
    <StoryScroll>
      {ROW_STATES.map(([title, state]) => (
        <StorySection
          key={state}
          title={title}
        >
          <Surface>
            <SettingsRow
              testID={`scan-reminders-row-${state}`}
              icon={Bell}
              title='Scan reminders'
              {...scanReminderRow(state, TIME)}
              onPress={noop}
            />
          </Surface>
        </StorySection>
      ))}
    </StoryScroll>
  )
}

/** 108: the row of Scan reminders in each of its five states. */
export const ScanReminderRows: Story = { render: () => <RowStates /> }

/** 109: the same, 360 dp wide: the second line wraps beside the badge. */
export const ScanReminderRowsNarrow: Story = { render: () => <RowStates />, decorators: [upTo360] }

/** The Reset app dialog over Settings (56). */
export const ResetDialog: Story = { args: { resetOpen: true } }

const storyStyles = StyleSheet.create({
  frame: {
    height: 700,
    overflow: 'hidden',
  },
  narrow: {
    flex: 1,
    width: 360,
  },
  upTo360: {
    flex: 1,
    maxWidth: 360,
  },
  // Taller than the list, so nothing scrolls, and lifted to the Spending group, so that Messages shows in full.
  messages: {
    height: 1560,
    marginTop: -160,
  },
  // Taller than the list, so nothing scrolls, and lifted so the frame shows its last 700 dp.
  lower: {
    height: 1560,
    marginTop: -860,
  },
})
