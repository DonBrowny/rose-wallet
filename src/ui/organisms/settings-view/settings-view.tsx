import type { ThemeChoice } from '@/theme/themes'
import { Surface } from '@/ui/atoms/surface/surface'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { InfoNote } from '@/ui/molecules/info-note/info-note'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import { SettingsRow, type SettingsRowProps } from '@/ui/molecules/settings-row/settings-row'
import { ThemePicker } from '@/ui/molecules/theme-picker/theme-picker'
import { ToastRoom } from '@/ui/molecules/toast/toast-room'
import { ConfirmDialog } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { receiptsSettingLine } from '@/utils/receipt/receipt-words'
import { scanReminderRow, type ScanReminderRowState } from '@/utils/reminder/scan-reminder-words'
import {
  Bell,
  Braces,
  FileUp,
  Goal,
  History,
  Info,
  LayoutGrid,
  Lightbulb,
  MessageCircleText,
  Paperclip,
  RotateCcw,
  Sheet,
  Sparkles,
  Store,
  TriangleAlert,
} from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { styles } from './settings-view.styles'

export interface SettingsViewProps {
  /** The one chosen: System until a theme is. */
  theme: ThemeChoice
  /** The monthly budget; undefined when none is set. */
  budget?: number
  /** How many categories are on the Home strip; undefined while it loads. */
  homeStripCount?: number
  /** How many message formats wait for a review; undefined while they load. */
  formatsToReview?: number
  /** Whether Rose may read SMS; undefined until it is known. */
  smsAccess?: boolean
  /**
   * The row of Scan reminders (107, 108): what is set, and the time from formatReminderTime(). Left out, Settings has
   * no such row.
   */
  scanReminders?: { state: ScanReminderRowState; time: string; onPress: () => void }
  /** How many statements were imported; undefined while they load. */
  pastImports?: number
  /** How many receipts are kept; undefined while they load. */
  receiptCount?: number
  /** The app's version: "1.3.0". */
  version: string
  /** Shows the Reset app dialog (56). */
  resetOpen?: boolean
  onBack: () => void
  onTheme: (choice: ThemeChoice) => void
  onBudget: () => void
  onCategories: () => void
  onMerchants: () => void
  onReceipts: () => void
  onMessageFormats: () => void
  onSmsAccess: () => void
  onImport: () => void
  onTemplates: () => void
  onPastImports: () => void
  onOnboarding: () => void
  onTour: () => void
  onAbout: () => void
  /** Opens the Reset app dialog. */
  onReset: () => void
  /** Cancel, Back or a scrim tap on the dialog. */
  onCloseReset: () => void
  /** The dialog's Reset button. */
  onConfirmReset: () => void
}

export const PRIVACY_NOTE =
  'Rose Wallet has no account, no server and no internet permission. Message text, payment screenshots and receipts are stored encrypted, and Rose sends nothing off the phone unless you share it.'

function budgetLine(budget?: number): string {
  return budget ? `${formatCurrency(budget)} · resets on the 1st` : 'Not set · tap to set one'
}

function pastImportsLine(count?: number): string | undefined {
  if (count === undefined) return undefined
  if (count === 0) return 'None yet'
  return count === 1 ? '1 file · undo it' : `${count} files · undo any of them`
}

function smsRow(granted?: boolean): Pick<SettingsRowProps, 'subtitle' | 'badge'> {
  if (granted === undefined) return {}
  return granted
    ? { subtitle: 'On · tap to manage in Android settings', badge: { label: 'On', tone: 'positive' } }
    : {
        subtitle: 'Off · tap to allow. Typed expenses and imports still work',
        badge: { label: 'Off', tone: 'warning' },
      }
}

interface GroupProps {
  title: string
  rows: (SettingsRowProps & { testID: string })[]
}

function Group({ title, rows }: GroupProps) {
  return (
    <View style={styles.group}>
      <SectionLabel
        title={title}
        style={styles.label(false)}
      />
      <Surface>
        {rows.map((row, index) => (
          <SettingsRow
            key={row.testID}
            {...row}
            divider={index < rows.length - 1}
          />
        ))}
      </Surface>
    </View>
  )
}

/**
 * Settings (12, 22): the theme, the groups of rows, the privacy note and the danger zone, with the Reset app dialog
 * (56).
 */
export function SettingsView({
  theme,
  budget,
  homeStripCount,
  formatsToReview,
  smsAccess,
  scanReminders,
  pastImports,
  receiptCount,
  version,
  resetOpen = false,
  onBack,
  onTheme,
  onBudget,
  onCategories,
  onMerchants,
  onReceipts,
  onMessageFormats,
  onSmsAccess,
  onImport,
  onTemplates,
  onPastImports,
  onOnboarding,
  onTour,
  onAbout,
  onReset,
  onCloseReset,
  onConfirmReset,
}: SettingsViewProps) {
  return (
    <View style={styles.container}>
      <AppBar
        title='Settings'
        onBack={onBack}
      />
      <ScrollView
        testID='settings-list'
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.group}>
          <SectionLabel
            title='Appearance'
            style={styles.label(true)}
          />
          <ThemePicker
            testID='settings-theme'
            value={theme}
            onChange={onTheme}
          />
        </View>
        <Group
          title='Spending'
          rows={[
            {
              testID: 'settings-budget',
              icon: Goal,
              title: 'Monthly budget',
              subtitle: budgetLine(budget),
              onPress: onBudget,
            },
            {
              testID: 'settings-categories',
              icon: LayoutGrid,
              title: 'Categories',
              subtitle:
                homeStripCount === undefined ? undefined : `${homeStripCount} on your home strip · add your own`,
              onPress: onCategories,
            },
            {
              testID: 'settings-merchants',
              icon: Store,
              title: 'Merchants',
              subtitle: 'Set a category, rename or combine',
              onPress: onMerchants,
            },
            {
              testID: 'settings-receipts',
              icon: Paperclip,
              title: 'Receipts',
              subtitle: receiptsSettingLine(receiptCount),
              onPress: onReceipts,
            },
          ]}
        />
        <Group
          title='Messages'
          rows={[
            {
              testID: 'settings-formats',
              icon: Braces,
              title: 'Message formats',
              subtitle: 'How each bank’s SMS is read',
              badge: formatsToReview ? { label: `${formatsToReview} to review`, tone: 'selected' } : undefined,
              onPress: onMessageFormats,
            },
            {
              testID: 'settings-sms',
              icon: MessageCircleText,
              title: 'SMS access',
              ...smsRow(smsAccess),
              onPress: onSmsAccess,
            },
            ...(scanReminders
              ? [
                  {
                    testID: 'settings-scan-reminders',
                    icon: Bell,
                    title: 'Scan reminders',
                    ...scanReminderRow(scanReminders.state, scanReminders.time),
                    onPress: scanReminders.onPress,
                  },
                ]
              : []),
          ]}
        />
        <Group
          title='Statements'
          rows={[
            {
              testID: 'settings-import',
              icon: FileUp,
              title: 'Import a statement',
              subtitle: 'Add expenses from an Excel or CSV statement',
              onPress: onImport,
            },
            {
              testID: 'settings-templates',
              icon: Sheet,
              title: 'Statement templates',
              subtitle: 'Bank layouts Rose can read',
              onPress: onTemplates,
            },
            {
              testID: 'settings-past-imports',
              icon: History,
              title: 'Past imports',
              subtitle: pastImportsLine(pastImports),
              onPress: onPastImports,
            },
          ]}
        />
        <Group
          title='Help'
          rows={[
            {
              testID: 'settings-onboarding',
              icon: Sparkles,
              title: 'Show onboarding again',
              subtitle: 'Privacy, budget and categories',
              onPress: onOnboarding,
            },
            {
              testID: 'settings-tour',
              icon: Lightbulb,
              title: 'Show the tour again',
              subtitle: 'Two short tips on Home',
              onPress: onTour,
            },
            {
              testID: 'settings-about',
              icon: Info,
              title: 'About Rose Wallet',
              subtitle: `Version ${version}`,
              onPress: onAbout,
            },
          ]}
        />
        <View style={styles.group}>
          <SectionLabel
            title='Privacy'
            style={styles.label(false)}
          />
          <InfoNote
            testID='settings-privacy'
            tone='inset'
            text={PRIVACY_NOTE}
          />
        </View>
        <Group
          title='Danger zone'
          rows={[
            {
              testID: 'settings-reset',
              icon: RotateCcw,
              tone: 'danger',
              title: 'Reset app',
              subtitle: 'Delete every expense, format, category and setting',
              onPress: onReset,
            },
          ]}
        />
        <ToastRoom />
      </ScrollView>
      <ConfirmDialog
        testID='reset-dialog'
        visible={resetOpen}
        onClose={onCloseReset}
        onConfirm={onConfirmReset}
        destructive
        icon={TriangleAlert}
        title='Reset app?'
        message='This deletes all your data on this phone: transactions with their screenshots and receipts, message formats, categories and settings. It can’t be undone.'
        confirmLabel='Reset'
      />
    </View>
  )
}
