import { ALL_CATEGORIES, QUICK_CATEGORIES } from '@/ui/molecules/merchant-card/merchant-card.stories'
import type { Meta, StoryObj } from '@storybook/react-native'
import { UNION_STATEMENT } from '@/gallery/sample-statements'
import { headerStepModel } from '@/utils/statement-template-builder/template-builder-model'
import { initTemplateBuilder } from '@/utils/statement-template-builder/template-builder-state'
import { View } from 'react-native'
import {
  ImportStatementView,
  type ImportActions,
  type ImportMerchant,
  type ImportPair,
  type ImportViewStep,
} from './import-statement-view'

const noop = () => {}
const done = async () => {}

export const NOOP_ACTIONS: ImportActions = {
  onBack: noop,
  onChooseFile: noop,
  onBrowseAllFiles: noop,
  onPastImports: noop,
  onTemplates: noop,
  onCancel: noop,
  onSubmitPassword: noop,
  onStartAgain: noop,
  onChooseAnother: noop,
  onChooseTemplate: noop,
  onMakeTemplate: noop,
  onContinue: noop,
  onSetDifferent: noop,
  onConfirmDuplicates: noop,
  onRenameMerchant: done,
  onCategorizeMerchant: done,
  onMergeMerchant: done,
  onFinishMerchants: noop,
  onDone: noop,
  onOpenMonth: noop,
  onEditTemplate: noop,
}

const FILE = { name: 'HDFC-savings-Dec-2026.xlsx', detail: 'Excel · 41 rows' }

const DETAILS = [
  { label: 'File', value: 'HDFC-savings-Dec-2026.xlsx' },
  { label: 'Template', value: 'HDFC savings account mine' },
  { label: 'Account', value: '•••• 4321' },
  { label: 'Period', value: '1 – 14 Dec 2026' },
]

const PAIRS: ImportPair[] = [
  {
    position: 3,
    statement: { merchant: 'Riverside Eatery', amount: 450.5, occurredAt: new Date(2026, 11, 6), source: 'statement' },
    existing: { merchant: 'Café Riverside', amount: 450.5, occurredAt: new Date(2026, 11, 5), source: 'sms' },
    different: false,
  },
  {
    position: 9,
    statement: { merchant: 'City Medicals', amount: 180, occurredAt: new Date(2026, 11, 12), source: 'statement' },
    existing: { merchant: 'Sample Pharmacy', amount: 180, occurredAt: new Date(2026, 11, 11), source: 'manual' },
    different: false,
  },
]

const MERCHANTS: ImportMerchant[] = [
  {
    name: 'Sunrise Milk Parlour',
    transactionCount: 1,
    total: 560,
    categoryName: 'Groceries',
    suggestion: null,
    mergedInto: null,
  },
  {
    name: 'Sample Stationers',
    transactionCount: 1,
    total: 340,
    categoryName: null,
    suggestion: null,
    mergedInto: null,
  },
  {
    name: 'SUNRISE DAIRY PVT',
    transactionCount: 2,
    total: 1120,
    categoryName: null,
    suggestion: 'Sunrise Dairy',
    mergedInto: null,
  },
]

function step(value: ImportViewStep) {
  return { step: value }
}

const meta = {
  title: 'Organisms/ImportStatementView',
  component: ImportStatementView,
  args: {
    step: { kind: 'start', notice: null },
    mode: 'import',
    quickCategories: QUICK_CATEGORIES,
    allCategories: ALL_CATEGORIES,
    actions: NOOP_ACTIONS,
    animate: false,
  },
  parameters: { controls: { include: ['mode'] } },
  // A fixed size: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='import-frame'
        style={{ height: 760 }}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof ImportStatementView>

export default meta

type Story = StoryObj<typeof meta>

/** Start (19). */
export const Start: Story = {}

/** Start again after a file picked from all files was not Excel or CSV. */
export const StartNotice: Story = { args: step({ kind: 'start', notice: 'notes.pdf is not an Excel or CSV file.' }) }

/** Start of a new template, from Statement templates: no links to Past imports or templates. */
export const TemplateStart: Story = { args: { mode: 'new-template' } }

/** Working: reading the picked file, before its name and rows are shown. */
export const Reading: Story = { args: step({ kind: 'working', stage: 0, file: null }) }

/** Working (29): checking for duplicates. */
export const Checking: Story = {
  args: step({ kind: 'working', stage: 1, file: { name: 'Union-Bank-May-2026.xlsx', detail: 'Excel · 38 rows' } }),
}

/** Working: importing. Cancel and Back wait until it is done. */
export const Importing: Story = { args: step({ kind: 'working', stage: 2, file: FILE }) }

/** Password needed (30). Open waits for a password. */
export const Password: Story = { args: step({ kind: 'password', fileName: 'example-protected.xlsx', wrong: false }) }

/** The password was not correct (31). */
export const PasswordWrong: Story = {
  args: step({ kind: 'password', fileName: 'example-protected.xlsx', wrong: true }),
}

/** Rose can't open this file (32). */
export const CantOpen: Story = {
  args: step({ kind: 'cant-open', file: { name: 'example-protected.xls', detail: 'Excel · protected' } }),
}

/** Which statement is this? (33). */
export const Which: Story = {
  args: step({
    kind: 'which',
    file: { name: 'HDFC-savings-Dec-2026.xlsx', detail: 'Excel' },
    templates: [
      { value: '7', label: 'HDFC savings account mine', detail: 'Your copy · replaces the built-in one' },
      { value: 'hdfc-savings', label: 'HDFC savings account', detail: 'Built in' },
      { value: 'hdfc-credit-card', label: 'HDFC credit card', detail: 'Built in' },
    ],
  }),
}

/** Before importing, with possible duplicates to review (20). */
export const BeforeReview: Story = {
  args: step({ kind: 'before', details: DETAILS, counts: { new: 29, alreadyInRose: 10, toReview: 2 }, changed: false }),
}

/** Before importing, nothing to review (34). */
export const BeforeImport: Story = {
  args: step({ kind: 'before', details: DETAILS, counts: { new: 29, alreadyInRose: 10, toReview: 0 }, changed: false }),
}

/** Before importing a statement that is all in Rose already. */
export const BeforeNothingNew: Story = {
  args: step({ kind: 'before', details: DETAILS, counts: { new: 0, alreadyInRose: 39, toReview: 0 }, changed: false }),
}

/** Transactions changed while importing: new numbers, and a line that says so. */
export const BeforeChanged: Story = {
  args: step({ kind: 'before', details: DETAILS, counts: { new: 28, alreadyInRose: 11, toReview: 2 }, changed: true }),
}

/** Already in Rose? (35): all the same transaction. */
export const Duplicates: Story = { args: step({ kind: 'duplicates', pairs: PAIRS, changed: false }) }

/** One marked different (36): the button says it is added. */
export const DuplicatesOne: Story = {
  args: step({ kind: 'duplicates', pairs: [PAIRS[0], { ...PAIRS[1], different: true }], changed: false }),
}

/** Asked again after transactions changed while importing. */
export const DuplicatesChanged: Story = { args: step({ kind: 'duplicates', pairs: PAIRS, changed: true }) }

/** New merchants (37). */
export const Merchants: Story = { args: step({ kind: 'merchants', merchants: MERCHANTS }) }

/** Statement imported (38). */
export const Done: Story = {
  args: step({
    kind: 'done',
    subtitle: 'HDFC savings account mine · 1 – 14 Dec 2026',
    added: 30,
    alreadyInRose: 11,
    separated: 1,
    monthLabel: 'December 2026',
  }),
}

/** Nothing was added: every row was in Rose already. */
export const DoneNothingNew: Story = {
  args: step({
    kind: 'done',
    subtitle: 'HDFC savings account mine · 1 – 14 Dec 2026',
    added: 0,
    alreadyInRose: 41,
    separated: 0,
    monthLabel: 'December 2026',
  }),
}

/** Import failed (39): the template could not read the file. */
export const Failed: Story = {
  args: step({
    kind: 'failed',
    file: { name: 'HDFC-savings-Dec-2026.xlsx', detail: 'Excel · HDFC savings account mine' },
    message:
      'Rose couldn’t find the columns of HDFC savings account mine in this file, so it stopped before adding anything. Edit the template, or choose another file.',
    canEditTemplate: true,
  }),
}

/** A file Rose cannot read at all: no template to edit. */
export const FailedUnreadable: Story = {
  args: step({
    kind: 'failed',
    file: { name: 'broken-statement.xlsx', detail: 'Excel' },
    message:
      'Rose couldn’t read this file as a bank statement, so it stopped before adding anything. Check that it is the Excel or CSV file from your bank, or choose another one.',
    canEditTemplate: false,
  }),
}

/** The template builder in the body: its first step (40). Every builder state is in Organisms/TemplateBuilderView. */
export const Builder: Story = {
  args: step({
    kind: 'builder',
    builder: {
      step: { kind: 'header', model: headerStepModel(initTemplateBuilder(UNION_STATEMENT, null)) },
      intro: 'Rose doesn’t know this bank’s layout yet. Tap the row with the column names.',
      leaveLabel: 'Choose another file',
      saveLabel: 'Save and import',
      actions: {
        onSelectRow: noop,
        onNext: noop,
        onBack: noop,
        onLeave: noop,
        onAssignRole: noop,
        onChooseDateFormat: noop,
        onEditField: noop,
        onSave: noop,
      },
    },
  }),
}

/** Long names and large numbers, 360 dp wide. */
export const Narrow: Story = {
  args: step({
    kind: 'before',
    details: [
      { label: 'File', value: 'State-Bank-of-India-joint-savings-account-statement-Apr-to-Dec-2026.xlsx' },
      { label: 'Template', value: 'State Bank of India savings account mine' },
      { label: 'Account', value: 'Not on the statement' },
      { label: 'Period', value: '28 Apr – 14 Dec 2026' },
    ],
    counts: { new: 12480, alreadyInRose: 3201, toReview: 128 },
    changed: false,
  }),
  decorators: [
    (Story) => (
      <View style={{ flex: 1, width: 360 }}>
        <Story />
      </View>
    ),
  ],
}

/** New merchants with long names, 360 dp wide. */
export const NarrowMerchants: Story = {
  args: step({
    kind: 'merchants',
    merchants: [
      {
        name: 'UPI PAYMENT TO SUNRISE DAIRY AND MILK PRODUCTS PRIVATE LIMITED',
        transactionCount: 128,
        total: 1234567.5,
        categoryName: null,
        suggestion: 'Sunrise Dairy and Milk Products',
        mergedInto: null,
      },
      ...MERCHANTS.slice(1),
    ],
  }),
  decorators: Narrow.decorators,
}
