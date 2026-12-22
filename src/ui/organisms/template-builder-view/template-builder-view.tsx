import { Icon } from '@/ui/atoms/icon/icon'
import { StepDots } from '@/ui/atoms/step-dots/step-dots'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { TextField, type TextFieldHandle } from '@/ui/atoms/text-field/text-field'
import { ColumnRoleCard } from '@/ui/molecules/column-role-card/column-role-card'
import type { ColumnRoleChoice } from '@/ui/molecules/column-role-card/column-roles'
import { FooterActionBar, type FooterActionBarProps } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import { HeaderRowGrid } from '@/ui/molecules/header-row-grid/header-row-grid'
import { NeedsChecklist } from '@/ui/molecules/needs-checklist/needs-checklist'
import { RadioList } from '@/ui/molecules/radio-list/radio-list'
import { ColumnRoleSheet } from '@/ui/organisms/column-role-sheet/column-role-sheet'
import {
  headerColumnCount,
  type ColumnsStepModel,
  type HeaderStepModel,
  type SaveStepModel,
} from '@/utils/statement-template-builder/template-builder-model'
import type { TemplateBuilderField } from '@/utils/statement-template-builder/template-builder-state'
import type { StatementColumnRole } from '@/utils/statement/types'
import { Calendar, Info, TriangleAlert } from 'lucide-react-native'
import { useRef, useState, type ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { NOTE_ICON_SIZE, QUESTION_ICON_SIZE, STEP_BARS_WIDTH, styles } from './template-builder-view.styles'

export type TemplateBuilderViewStep =
  | { kind: 'header'; model: HeaderStepModel }
  | { kind: 'columns'; model: ColumnsStepModel }
  | { kind: 'save'; model: SaveStepModel }

export interface TemplateBuilderActions {
  onSelectRow: (rowIndex: number) => void
  /** Next: from the header row to the columns, and from the columns to the preview. */
  onNext: () => void
  /** Back on the columns and preview steps: the step before, marks kept. */
  onBack: () => void
  /** The header row step's other button: Choose another file, or Cancel. */
  onLeave: () => void
  /** Null clears the column: Not used. */
  onAssignRole: (columnIndex: number, role: StatementColumnRole | null) => void
  onChooseDateFormat: (format: string) => void
  onEditField: (field: TemplateBuilderField, value: string) => void
  onSave: () => void
}

export interface TemplateBuilderViewProps {
  step: TemplateBuilderViewStep
  /** Under the first step's heading: why the user is here. */
  intro: string
  /** The header row step's other button: "Choose another file", or "Cancel". */
  leaveLabel: string
  /** "Save and import", or "Save" when only a template is made or edited. */
  saveLabel: string
  /** Saving: the save button waits. */
  saving?: boolean
  actions: TemplateBuilderActions
  /** Opens the role sheet of this column at first: for the gallery. */
  initialRoleSheet?: number
  testID?: string
}

const STEP_NAMES = { header: 'Header row', columns: 'Columns', save: 'Check and name' }
const STEP_NUMBERS = { header: 1, columns: 2, save: 3 }

/**
 * The template builder (DESIGN_SPEC §6.2, 40 to 48): pick the header row, say what each column holds, check what
 * the template reads and name it. Takes each step's model; the screen keeps the marks and saves.
 */
export function TemplateBuilderView(props: TemplateBuilderViewProps) {
  const { step, testID = 'builder' } = props
  // The column whose role sheet is open, and the last one opened: it stays in the sheet while the sheet slides away
  const [sheetColumn, setSheetColumn] = useState<number | null>(props.initialRoleSheet ?? null)
  const [lastColumn, setLastColumn] = useState<number | null>(props.initialRoleSheet ?? null)
  function openRoleSheet(columnIndex: number) {
    setSheetColumn(columnIndex)
    setLastColumn(columnIndex)
  }
  const { content, footer, sticky } = stepBody(props, testID, openRoleSheet)
  return (
    <View
      testID={testID}
      style={styles.container}
    >
      <ScrollView
        testID={`${testID}-step-${step.kind}`}
        keyboardShouldPersistTaps='handled'
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={sticky}
        style={styles.scroll}
      >
        <StepDots
          total={3}
          step={STEP_NUMBERS[step.kind]}
          label={`Step ${STEP_NUMBERS[step.kind]} of 3 · ${STEP_NAMES[step.kind]}`}
          width={STEP_BARS_WIDTH}
          style={styles.steps}
        />
        {content}
      </ScrollView>
      <FooterActionBar {...footer} />
      {step.kind === 'columns' ? (
        <RoleSheet
          model={step.model}
          open={sheetColumn !== null}
          columnIndex={lastColumn}
          onClose={() => setSheetColumn(null)}
          onAssignRole={props.actions.onAssignRole}
          testID={testID}
        />
      ) : null}
    </View>
  )
}

interface Body {
  content: ReactNode
  footer: FooterActionBarProps
  /** Children of the scroll view that stay in view: the checklist. */
  sticky?: number[]
}

function stepBody(props: TemplateBuilderViewProps, testID: string, openRoleSheet: (columnIndex: number) => void): Body {
  switch (props.step.kind) {
    case 'header':
      return headerBody(props.step.model, props, testID)
    case 'columns':
      return columnsBody(props.step.model, props, testID, openRoleSheet)
    case 'save':
      return saveBody(props.step.model, props, testID)
  }
}

function Heading({ children }: { children: string }) {
  return (
    <Text
      variant='headingMd'
      accessibilityRole='header'
    >
      {children}
    </Text>
  )
}

function Paragraph({ children }: { children: string }) {
  return (
    <Text
      variant='caption'
      tone='muted'
      paragraph
    >
      {children}
    </Text>
  )
}

/** A line above the buttons: what is still missing. */
function Note({ text, testID }: { text: string; testID: string }) {
  return (
    <View
      testID={testID}
      accessible
      accessibilityLiveRegion='polite'
      style={styles.note}
    >
      <Icon
        icon={Info}
        color='warningIcon'
        size={NOTE_ICON_SIZE}
      />
      <Text
        variant='caption'
        tone='warning'
        style={styles.noteText}
      >
        {text}
      </Text>
    </View>
  )
}

function headerBody(model: HeaderStepModel, props: TemplateBuilderViewProps, testID: string): Body {
  return {
    content: (
      <HeaderStep
        model={model}
        intro={props.intro}
        onSelectRow={props.actions.onSelectRow}
        testID={testID}
      />
    ),
    footer: {
      secondary: { label: props.leaveLabel, onPress: props.actions.onLeave, testID: `${testID}-leave` },
      primary: {
        label: 'Next',
        onPress: props.actions.onNext,
        disabled: model.selectedRow === null,
        testID: `${testID}-next`,
      },
    },
  }
}

function HeaderStep({
  model,
  intro,
  onSelectRow,
  testID,
}: {
  model: HeaderStepModel
  intro: string
  onSelectRow: (rowIndex: number) => void
  testID: string
}) {
  const [shown, setShown] = useState(model.initialRows)
  const rows = model.rows.slice(0, shown)
  return (
    <View style={styles.content(14)}>
      <Heading>Which row names the columns?</Heading>
      <Paragraph>{intro}</Paragraph>
      <HeaderRowGrid
        testID={`${testID}-grid`}
        rows={rows}
        columnWidths={model.columnWidths}
        columnCount={headerColumnCount(rows)}
        candidates={model.candidates}
        selectedRow={model.selectedRow}
        onSelectRow={onSelectRow}
      />
      {shown < model.rows.length ? (
        <TextButton
          testID={`${testID}-more-rows`}
          label='Show more rows'
          onPress={() => setShown(Math.min(model.rows.length, shown + model.initialRows))}
          style={styles.more}
        />
      ) : null}
    </View>
  )
}

function columnsBody(
  model: ColumnsStepModel,
  props: TemplateBuilderViewProps,
  testID: string,
  openRoleSheet: (columnIndex: number) => void
): Body {
  const { actions } = props
  const content = [
    <View
      key='intro'
      style={styles.columnsIntro}
    >
      <Heading>What is in each column?</Heading>
      <Paragraph>
        {model.amount
          ? 'One column holds money in and out. Tell Rose how to tell them apart.'
          : 'Rose marked what it could tell. Tap a role to change it. Reference is optional; leave the rest as Not used.'}
      </Paragraph>
    </View>,
    // Sticky: a child of the scroll view of its own
    <View
      key='needs'
      style={styles.sticky}
    >
      <NeedsChecklist
        testID={`${testID}-needs`}
        items={model.checklist}
      />
    </View>,
    <View
      key='columns'
      style={styles.columns}
    >
      {model.dateFormats ? (
        <View
          testID={`${testID}-date-question`}
          style={styles.question}
        >
          <View style={styles.questionTitle}>
            <Icon
              icon={Calendar}
              color='warningIcon'
              size={QUESTION_ICON_SIZE}
            />
            <Text
              variant='title'
              weight='semibold'
              accessibilityRole='header'
            >
              How are the dates written?
            </Text>
          </View>
          <Text
            variant='meta'
            tone='muted'
            paragraph
            style={styles.questionText}
          >
            These samples fit more than one format. Pick the one your bank uses.
          </Text>
          <RadioList
            testID={`${testID}-date-format`}
            accessibilityLabel='Date format'
            options={model.dateFormats.options}
            value={model.dateFormats.chosen}
            onChange={actions.onChooseDateFormat}
          />
        </View>
      ) : null}
      {model.columns.map((column) => (
        <ColumnRoleCard
          key={column.columnIndex}
          testID={`${testID}-column-${column.columnIndex}`}
          header={column.header}
          samples={column.samples}
          role={column.role ?? 'none'}
          detected={column.detected}
          onChangeRole={() => openRoleSheet(column.columnIndex)}
        >
          {model.amount?.columnIndex === column.columnIndex ? (
            <>
              <TextField
                testID={`${testID}-cr-marker`}
                label='Credits end with'
                value={model.amount.crMarker}
                autoCapitalize='none'
                autoCorrect={false}
                onChangeText={(value) => actions.onEditField('crMarker', value)}
              />
              <TextField
                testID={`${testID}-dr-marker`}
                label='Debits end with (optional)'
                value={model.amount.drMarker}
                autoCapitalize='none'
                autoCorrect={false}
                onChangeText={(value) => actions.onEditField('drMarker', value)}
              />
              <Text
                variant='meta'
                tone='subtle'
              >
                {model.amount.hint}
              </Text>
            </>
          ) : null}
        </ColumnRoleCard>
      ))}
    </View>,
  ]

  return {
    content,
    // The step indicator is child 0, the heading 1, the checklist 2
    sticky: [2],
    footer: {
      children: model.problem ? (
        <Note
          testID={`${testID}-problem`}
          text={model.problem}
        />
      ) : undefined,
      secondary: { label: 'Back', onPress: actions.onBack, testID: `${testID}-back` },
      primary: { label: 'Next', onPress: actions.onNext, disabled: model.problem !== null, testID: `${testID}-next` },
    },
  }
}

function RoleSheet({
  model,
  open,
  columnIndex,
  onClose,
  onAssignRole,
  testID,
}: {
  model: ColumnsStepModel
  open: boolean
  columnIndex: number | null
  onClose: () => void
  onAssignRole: (columnIndex: number, role: StatementColumnRole | null) => void
  testID: string
}) {
  const column = model.columns.find((entry) => entry.columnIndex === columnIndex)
  const owners: Partial<Record<StatementColumnRole, string>> = {}
  for (const other of model.columns) {
    if (other.role && other.columnIndex !== columnIndex) owners[other.role] = other.header
  }

  return (
    <ColumnRoleSheet
      testID={`${testID}-role-sheet`}
      visible={open && column !== undefined}
      header={column?.header ?? ''}
      samples={column?.samples ?? []}
      role={column?.role ?? 'none'}
      owners={owners}
      onClose={onClose}
      onDone={(role: ColumnRoleChoice) => {
        onClose()
        if (column && role !== (column.role ?? 'none')) {
          onAssignRole(column.columnIndex, role === 'none' ? null : role)
        }
      }}
    />
  )
}

function saveBody(model: SaveStepModel, props: TemplateBuilderViewProps, testID: string): Body {
  const { actions, saving = false } = props
  const { result } = model
  const content = (
    <View style={styles.content(14)}>
      {result.ok ? (
        <>
          <Heading>{`Rose read ${result.count} ${result.count === 1 ? 'transaction' : 'transactions'}`}</Heading>
          <Paragraph>Check the first ones look right before saving. Money in shows with a +.</Paragraph>
          <Surface testID={`${testID}-preview`}>
            {result.rows.map((row, index) => (
              <View
                key={row.rowIndex}
                accessible
                accessibilityLabel={`${row.description}, ${row.date}, ${row.credit ? 'money in' : 'money out'} ${row.amount}`}
                style={styles.previewRow(index > 0)}
              >
                <View style={styles.previewText}>
                  <Text
                    variant='caption'
                    weight='medium'
                    numberOfLines={1}
                  >
                    {row.description}
                  </Text>
                  <Text
                    variant='meta'
                    tone='subtle'
                    style={styles.previewDate}
                  >
                    {row.date}
                  </Text>
                </View>
                <Text
                  weight='medium'
                  tone={row.credit ? 'positive' : 'primary'}
                  tabular
                >
                  {row.amount}
                </Text>
              </View>
            ))}
          </Surface>
          {result.warnings.map((line) => (
            <Note
              key={line}
              testID={`${testID}-warning`}
              text={line}
            />
          ))}
        </>
      ) : (
        <>
          <Heading>This template can’t read the statement</Heading>
          <Surface
            testID={`${testID}-reason`}
            tone='warning'
            accessible
            style={styles.reason}
          >
            <View style={styles.reasonIcon}>
              <Icon
                icon={TriangleAlert}
                color='warningIcon'
                size={QUESTION_ICON_SIZE}
              />
            </View>
            <Text
              variant='caption'
              tone='warning'
              paragraph
              style={styles.reasonText}
            >
              {result.lead ? (
                <Text
                  variant='caption'
                  tone='warning'
                  weight='semibold'
                >
                  {`${result.lead} `}
                </Text>
              ) : null}
              {result.text}
            </Text>
          </Surface>
        </>
      )}
      <NameFields
        name={model.name}
        bank={model.bank}
        onEditField={actions.onEditField}
        testID={testID}
      />
    </View>
  )

  const save = {
    label: saving ? 'Saving…' : props.saveLabel,
    onPress: actions.onSave,
    disabled: !model.canSave || saving,
    testID: `${testID}-save`,
  }
  const back = { label: 'Back', onPress: actions.onBack, disabled: saving, testID: `${testID}-back` }
  return {
    content,
    // 48: the template can't read the file, so Back is the one filled button and Save waits
    footer: result.ok
      ? {
          children: model.problem ? (
            <Note
              testID={`${testID}-problem`}
              text={model.problem}
            />
          ) : undefined,
          secondary: back,
          primary: save,
        }
      : { secondary: { ...back, kind: 'primary' }, primary: { ...save, kind: 'secondary' } },
  }
}

interface NameFieldsProps {
  name: string
  bank: string
  onEditField: TemplateBuilderActions['onEditField']
  testID: string
}

/** Name, then Bank: the keyboard's Next moves on to Bank. */
function NameFields({ name, bank, onEditField, testID }: NameFieldsProps) {
  const bankRef = useRef<TextFieldHandle>(null)
  return (
    <>
      <TextField
        testID={`${testID}-name`}
        label='Name'
        value={name}
        placeholder='e.g. Savings account'
        returnKeyType='next'
        submitBehavior='submit'
        onSubmitEditing={() => bankRef.current?.focus()}
        onChangeText={(value) => onEditField('name', value)}
      />
      <TextField
        ref={bankRef}
        testID={`${testID}-bank`}
        label='Bank'
        value={bank}
        placeholder='e.g. Example Bank'
        onChangeText={(value) => onEditField('bank', value)}
      />
    </>
  )
}
