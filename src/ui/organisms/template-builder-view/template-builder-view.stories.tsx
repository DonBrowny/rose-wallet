import {
  AMOUNT_STATEMENT,
  EIGHT_COLUMN_STATEMENT,
  LONG_STATEMENT,
  UNION_AMBIGUOUS_STATEMENT,
  UNION_LONG_STATEMENT,
  UNION_STATEMENT,
} from '@/gallery/sample-statements'
import { ALL_CATEGORIES, QUICK_CATEGORIES } from '@/ui/molecules/merchant-card/merchant-card.stories'
import { BehindSheets } from '@/ui/organisms/bottom-sheet/sheet-host'
import { ImportStatementView } from '@/ui/organisms/import-statement-view/import-statement-view'
import { NOOP_ACTIONS } from '@/ui/organisms/import-statement-view/import-statement-view.stories'
import { dryRunTemplate } from '@/utils/statement-template-builder/dry-run-template'
import {
  columnsStepModel,
  headerStepModel,
  saveStepModel,
} from '@/utils/statement-template-builder/template-builder-model'
import {
  initTemplateBuilder,
  templateBuilderReducer,
  type TemplateBuilderAction,
} from '@/utils/statement-template-builder/template-builder-state'
import type { StatementCell } from '@/utils/statement/types'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useReducer } from 'react'
import { View } from 'react-native'
import {
  TemplateBuilderView,
  type TemplateBuilderActions,
  type TemplateBuilderViewProps,
  type TemplateBuilderViewStep,
} from './template-builder-view'

const noop = () => {}

const NOOP: TemplateBuilderActions = {
  onSelectRow: noop,
  onNext: noop,
  onBack: noop,
  onLeave: noop,
  onAssignRole: noop,
  onChooseDateFormat: noop,
  onEditField: noop,
  onSave: noop,
}

const NEW_INTRO =
  'Rose doesn’t know this bank’s layout yet. Set it up once from this file, and Rose reads the next statement from this bank by itself. Tap the row with the column names.'

/** The builder's state after these actions, as the step the view draws. */
function builderStep(rows: StatementCell[][], ...actions: TemplateBuilderAction[]): TemplateBuilderViewStep {
  const state = actions.reduce(templateBuilderReducer, initTemplateBuilder(rows, null))
  if (state.step === 'header') return { kind: 'header', model: headerStepModel(state) }
  if (state.step === 'columns') return { kind: 'columns', model: columnsStepModel(state) }
  return { kind: 'save', model: saveStepModel(state, dryRunTemplate(state)) }
}

const UNION_HEADER: TemplateBuilderAction = { type: 'choose-header-row', rowIndex: 5 }
const TO_COLUMNS: TemplateBuilderAction = { type: 'go-to', step: 'columns' }
const TO_SAVE: TemplateBuilderAction = { type: 'go-to', step: 'save' }
const NAMED: TemplateBuilderAction[] = [
  { type: 'edit', field: 'name', value: 'Union Bank savings' },
  { type: 'edit', field: 'bank', value: 'Union Bank' },
]

/** The builder as the user steps through it, from Pick a statement on. */
function Interactive({ rows }: { rows: StatementCell[][] }) {
  const [state, dispatch] = useReducer(templateBuilderReducer, rows, (sheet) => initTemplateBuilder(sheet, null))
  const step: TemplateBuilderViewStep =
    state.step === 'header'
      ? { kind: 'header', model: headerStepModel(state) }
      : state.step === 'columns'
        ? { kind: 'columns', model: columnsStepModel(state) }
        : { kind: 'save', model: saveStepModel(state, dryRunTemplate(state)) }
  return (
    <TemplateBuilderView
      step={step}
      intro={NEW_INTRO}
      leaveLabel='Choose another file'
      saveLabel='Save and import'
      actions={{
        ...NOOP,
        onSelectRow: (rowIndex) => dispatch({ type: 'choose-header-row', rowIndex }),
        onNext: () => dispatch({ type: 'go-to', step: state.step === 'header' ? 'columns' : 'save' }),
        onBack: () => dispatch({ type: 'go-to', step: state.step === 'save' ? 'columns' : 'header' }),
        onAssignRole: (columnIndex, role) => dispatch({ type: 'assign-role', columnIndex, role }),
        onChooseDateFormat: (format) => dispatch({ type: 'choose-date-format', format }),
        onEditField: (field, value) => dispatch({ type: 'edit', field, value }),
      }}
    />
  )
}

const meta = {
  title: 'Organisms/TemplateBuilderView',
  component: TemplateBuilderView,
  args: {
    step: builderStep(UNION_STATEMENT),
    intro: NEW_INTRO,
    leaveLabel: 'Choose another file',
    saveLabel: 'Save and import',
    saving: false,
    actions: NOOP,
  },
  argTypes: { step: { control: false }, actions: { control: false } },
  // Under the import flow's app bar, at a fixed size: the room Storybook leaves can change between two screenshots
  render: (args: TemplateBuilderViewProps) => (
    <ImportStatementView
      step={{ kind: 'builder', builder: args }}
      quickCategories={QUICK_CATEGORIES}
      allCategories={ALL_CATEGORIES}
      actions={NOOP_ACTIONS}
      animate={false}
    />
  ),
  decorators: [
    (Story) => (
      <BehindSheets>
        <View
          testID='builder-frame'
          style={{ height: 760 }}
        >
          <Story />
        </View>
      </BehindSheets>
    ),
  ],
} satisfies Meta<typeof TemplateBuilderView>

export default meta

type Story = StoryObj<typeof meta>

/** Step through the builder with the 45 statement, whose dates fit two formats. */
export const Playground: Story = { render: () => <Interactive rows={UNION_AMBIGUOUS_STATEMENT} /> }

/** 40: no row chosen yet; the header-like row has a dashed outline, and Next waits. */
export const Header: Story = {}

/** 41: the header row chosen. */
export const HeaderSelected: Story = { args: { step: builderStep(UNION_STATEMENT, UNION_HEADER) } }

/** A sheet with no row that looks like a header. */
export const HeaderNoCandidates: Story = {
  args: {
    step: builderStep([['Sample Bank statement'], ['A', 'B', 'C'], ['02/05/2026', 'SAMPLE BAKERY', '180.00']]),
  },
}

/** A long statement: the first 20 rows, then Show more rows at the end of the page. */
export const HeaderLong: Story = { args: { step: builderStep(UNION_LONG_STATEMENT, UNION_HEADER) } }

/** The header row step 360 dp wide: Choose another file beside Next. */
export const HeaderNarrow: Story = {
  args: { step: builderStep(UNION_STATEMENT, UNION_HEADER) },
  decorators: [
    (Story) => (
      <View style={{ flex: 1, width: 360 }}>
        <Story />
      </View>
    ),
  ],
}

/** Editing a template from Statement templates: its header row is chosen, and the other button is Cancel. */
export const HeaderEditing: Story = {
  args: {
    step: builderStep(UNION_STATEMENT, UNION_HEADER),
    intro: 'Check the layout against this file and change what differs. Tap the row with the column names.',
    leaveLabel: 'Cancel',
    saveLabel: 'Save',
  },
}

/** 42: Rose marked four columns; Cr Amount is not used, so money in is missing. */
export const Columns: Story = {
  args: {
    step: builderStep(UNION_STATEMENT, UNION_HEADER, TO_COLUMNS, {
      type: 'assign-role',
      columnIndex: 4,
      role: null,
    }),
  },
}

/** 43: the role sheet of Cr Amount. */
export const RoleSheet: Story = { args: { ...Columns.args, initialRoleSheet: 4 } }

/** 44: everything Rose needs is marked. */
export const ColumnsDone: Story = { args: { step: builderStep(UNION_STATEMENT, UNION_HEADER, TO_COLUMNS) } }

/** 45: the dates fit day first and month first, so Next waits for the answer. */
export const DateFormat: Story = { args: { step: builderStep(UNION_AMBIGUOUS_STATEMENT, UNION_HEADER, TO_COLUMNS) } }

/** 45 answered: day first ticked, and Next goes on. */
export const DateFormatAnswered: Story = {
  args: {
    step: builderStep(UNION_AMBIGUOUS_STATEMENT, UNION_HEADER, TO_COLUMNS, {
      type: 'choose-date-format',
      format: 'dd-MM-yyyy',
    }),
  },
}

/** 46: one Amount column, with what credits and debits end with. */
export const Amount: Story = {
  args: { step: builderStep(AMOUNT_STATEMENT, { type: 'choose-header-row', rowIndex: 1 }, TO_COLUMNS) },
}

/** Nothing marked: every column Not used. */
export const NothingMarked: Story = {
  args: {
    step: builderStep(
      UNION_STATEMENT,
      UNION_HEADER,
      TO_COLUMNS,
      ...[0, 1, 2, 3, 4].map((columnIndex): TemplateBuilderAction => ({ type: 'assign-role', columnIndex, role: null }))
    ),
  },
}

/** The date column holds no dates Rose reads. */
export const UnreadableDates: Story = {
  args: {
    step: builderStep(UNION_STATEMENT, UNION_HEADER, TO_COLUMNS, { type: 'assign-role', columnIndex: 1, role: 'date' }),
  },
}

/** Eight columns, 393 dp wide: cards, so the page never scrolls sideways. */
export const EightColumns: Story = {
  args: {
    step: builderStep(EIGHT_COLUMN_STATEMENT, { type: 'choose-header-row', rowIndex: 1 }, TO_COLUMNS),
  },
  decorators: [
    (Story) => (
      <View style={{ flex: 1, width: 393 }}>
        <Story />
      </View>
    ),
  ],
}

/** The header row of eight columns, 393 dp wide: the grid scrolls sideways inside its card. */
export const EightColumnsHeader: Story = {
  args: { step: builderStep(EIGHT_COLUMN_STATEMENT, { type: 'choose-header-row', rowIndex: 1 }) },
  decorators: EightColumns.decorators,
}

/** Long column names and values, 360 dp wide. */
export const Narrow: Story = {
  args: { step: builderStep(LONG_STATEMENT, { type: 'choose-header-row', rowIndex: 1 }, TO_COLUMNS) },
  decorators: [
    (Story) => (
      <View style={{ flex: 1, width: 360 }}>
        <Story />
      </View>
    ),
  ],
}

/** 47: the first rows read, money in with a plus, named. */
export const Preview: Story = {
  args: { step: builderStep(UNION_STATEMENT, UNION_HEADER, TO_COLUMNS, TO_SAVE, ...NAMED) },
}

/** No name or bank yet: Save waits, and the line above the buttons says why. */
export const PreviewUnnamed: Story = {
  args: { step: builderStep(UNION_STATEMENT, UNION_HEADER, TO_COLUMNS, TO_SAVE) },
}

/** Saving: the button waits. Editing a template from Statement templates, it says Save. */
export const PreviewSaving: Story = { args: { ...Preview.args, saving: true, saveLabel: 'Save' } }

/** Amounts the markers can't read are skipped, and the preview says so. */
export const PreviewWarnings: Story = {
  args: {
    step: builderStep(
      AMOUNT_STATEMENT,
      { type: 'choose-header-row', rowIndex: 1 },
      TO_COLUMNS,
      { type: 'edit', field: 'drMarker', value: '' },
      TO_SAVE,
      ...NAMED
    ),
  },
}

/** 48: the template reads no row, so it says why, and Save is disabled. */
export const PreviewError: Story = {
  args: {
    step: builderStep(
      AMOUNT_STATEMENT,
      { type: 'choose-header-row', rowIndex: 1 },
      TO_COLUMNS,
      { type: 'edit', field: 'crMarker', value: 'CR' },
      { type: 'edit', field: 'drMarker', value: '' },
      TO_SAVE,
      ...NAMED
    ),
  },
}

/** Long descriptions and large amounts read, 360 dp wide. */
export const PreviewNarrow: Story = {
  args: {
    step: builderStep(
      LONG_STATEMENT,
      { type: 'choose-header-row', rowIndex: 1 },
      TO_COLUMNS,
      TO_SAVE,
      { type: 'edit', field: 'name', value: 'State Bank of Sample Nagar joint savings account' },
      { type: 'edit', field: 'bank', value: 'State Bank of Sample Nagar' }
    ),
  },
  decorators: Narrow.decorators,
}
