import { SYSTEM, themeChoices } from '@/theme/themes'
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
    version: '1.3.0',
    resetOpen: false,
    onBack: noop,
    onTheme: noop,
    onBudget: noop,
    onCategories: noop,
    onMerchants: noop,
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
  args: { homeStripCount: undefined, formatsToReview: undefined, smsAccess: undefined, pastImports: undefined },
}

/** A new user: no budget, nothing to review, nothing imported. */
export const NothingYet: Story = { args: { budget: undefined, formatsToReview: 0, pastImports: 0 } }

/** One import, and large numbers on a phone 360 dp wide. */
export const LargeNarrow: Story = {
  args: { budget: 99999999, formatsToReview: 128, pastImports: 1, smsAccess: false },
  decorators: [narrow],
}

/** The row of the receipts (98), as #257 turns it on. */
export const WithReceipts: Story = { args: { onReceipts: noop, receiptCount: 14 } }

export const NoReceiptsYet: Story = { args: { onReceipts: noop, receiptCount: 0 } }

export const OneReceipt: Story = { args: { onReceipts: noop, receiptCount: 1 } }

/** They are not counted yet. */
export const ReceiptsLoading: Story = { args: { onReceipts: noop } }

/** Many receipts, on a phone 360 dp wide. */
export const ManyReceiptsNarrow: Story = {
  args: { onReceipts: noop, receiptCount: 1204 },
  decorators: [narrow],
}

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
  // Taller than the list, so nothing scrolls, and lifted so the frame shows its last 700 dp.
  lower: {
    height: 1480,
    marginTop: -780,
  },
})
