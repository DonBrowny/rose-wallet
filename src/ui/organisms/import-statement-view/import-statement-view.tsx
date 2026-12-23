import { Button } from '@/ui/atoms/button/button'
import { Icon } from '@/ui/atoms/icon/icon'
import { ProgressBar } from '@/ui/atoms/progress-bar/progress-bar'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { TextField } from '@/ui/atoms/text-field/text-field'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { CountList } from '@/ui/molecules/count-list/count-list'
import { DuplicateCard, type DuplicateSide } from '@/ui/molecules/duplicate-card/duplicate-card'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { FileChip } from '@/ui/molecules/file-chip/file-chip'
import { FooterActionBar, type FooterActionBarProps } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import { KeyValueList, type KeyValueItem } from '@/ui/molecules/key-value-list/key-value-list'
import { MerchantCard, type MerchantCardCategory } from '@/ui/molecules/merchant-card/merchant-card'
import { ProgressSteps } from '@/ui/molecules/progress-steps/progress-steps'
import { RadioList, type RadioOption } from '@/ui/molecules/radio-list/radio-list'
import { KEYBOARD_ROOM } from '@/ui/molecules/close-match-note/close-match-note'
import { ToastRoom } from '@/ui/molecules/toast/toast-room'
import {
  TemplateBuilderView,
  type TemplateBuilderViewProps,
} from '@/ui/organisms/template-builder-view/template-builder-view'
import { Check, FileUp, FolderOpen, History, Info, Lock, Pencil, Plus, Sheet, TriangleAlert } from 'lucide-react-native'
import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { DROP_ZONE_ICON_SIZE, NOTE_ICON_SIZE, styles } from './import-statement-view.styles'

/** The file being imported, as the file chip shows it. */
export interface ImportFile {
  name: string
  /** "Excel · 38 rows". */
  detail: string
}

export interface ImportCounts {
  new: number
  alreadyInRose: number
  toReview: number
}

export interface ImportPair {
  /** The statement row's position: what the answer refers to. */
  position: number
  statement: DuplicateSide
  existing: DuplicateSide
  different: boolean
}

export interface ImportMerchant {
  name: string
  transactionCount: number
  total: number
  categoryName: string | null
  suggestion: string | null
  mergedInto: string | null
}

/** Reading statement, Checking for duplicates, Importing. */
export type ImportStage = 0 | 1 | 2

export type ImportViewStep =
  /** 19. `notice` says why the last file was not used. */
  | { kind: 'start'; notice: string | null }
  /** 29. `file` is null while the picked file is read. */
  | { kind: 'working'; stage: ImportStage; file: ImportFile | null }
  /** 30, 31. */
  | { kind: 'password'; fileName: string; wrong: boolean }
  /** 32: protected in a way Rose cannot open. */
  | { kind: 'cant-open'; file: ImportFile }
  /** 33. */
  | { kind: 'which'; file: ImportFile; templates: RadioOption<string>[] }
  /** 20, 34. `changed`: the ledger changed while importing, and these are the new numbers. */
  | { kind: 'before'; details: KeyValueItem[]; counts: ImportCounts; changed: boolean }
  /** 35, 36. */
  | { kind: 'duplicates'; pairs: ImportPair[]; changed: boolean }
  /** 37. */
  | { kind: 'merchants'; merchants: ImportMerchant[] }
  /** 38. `monthLabel`: the statement's last month, "December 2026", or null with no rows. */
  | {
      kind: 'done'
      subtitle: string
      added: number
      alreadyInRose: number
      separated: number
      monthLabel: string | null
    }
  /** 39. */
  | { kind: 'failed'; file: ImportFile | null; message: string; canEditTemplate: boolean }
  /** The template builder steps (40 to 48). */
  | { kind: 'builder'; builder: TemplateBuilderViewProps }

/** import: importing a statement. new-template, edit-template: from Statement templates. */
export type ImportMode = 'import' | 'new-template' | 'edit-template'

export interface ImportActions {
  /** Back and Android back, by the rule of the step (importBackAction). */
  onBack: () => void
  onChooseFile: () => void
  onBrowseAllFiles: () => void
  onPastImports: () => void
  onTemplates: () => void
  /** Working: stop and go back to Start. */
  onCancel: () => void
  onSubmitPassword: (password: string) => void
  /** Back to Start: Cancel on Password and Before importing. */
  onStartAgain: () => void
  /** Choose another file, from Can't open and Import failed: back to Start, with the file picker open. */
  onChooseAnother: () => void
  onChooseTemplate: (templateId: string) => void
  onMakeTemplate: () => void
  onContinue: () => void
  onSetDifferent: (position: number, different: boolean) => void
  onConfirmDuplicates: () => void
  onRenameMerchant: (index: number, name: string) => Promise<void>
  onCategorizeMerchant: (index: number, categoryName: string) => Promise<void>
  onMergeMerchant: (index: number) => Promise<void>
  onFinishMerchants: () => void
  onDone: () => void
  onOpenMonth: () => void
  onEditTemplate: () => void
}

export interface ImportStatementViewProps {
  step: ImportViewStep
  mode?: ImportMode
  /** The categories offered on each new merchant. */
  quickCategories: MerchantCardCategory[]
  /** Every category, for the close match on "Another category" and the look of one not among the quick four. */
  allCategories: MerchantCardCategory[]
  actions: ImportActions
  /** The running step's ring turns, and the password field takes the focus. False holds both still, for screenshots. */
  animate?: boolean
  testID?: string
}

const TITLES: Record<ImportMode, string> = {
  import: 'Import a statement',
  'new-template': 'New template',
  'edit-template': 'Edit template',
}

const STAGE_PROGRESS = [0.2, 0.55, 0.85]

interface Body {
  content: ReactNode
  footer?: FooterActionBarProps
}

function Heading({ children }: { children: string }) {
  return (
    <View style={styles.heading}>
      <Text
        variant='headingMd'
        accessibilityRole='header'
      >
        {children}
      </Text>
    </View>
  )
}

function Intro({ children }: { children: ReactNode }) {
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

function Changed({ children }: { children: string }) {
  return (
    <Text
      testID='import-changed'
      variant='caption'
      tone='warning'
      paragraph
      accessibilityLiveRegion='polite'
    >
      {children}
    </Text>
  )
}

function Start({ notice, mode, actions }: { notice: string | null; mode: ImportMode; actions: ImportActions }) {
  const importing = mode === 'import'
  return (
    <>
      <Heading>{importing ? 'Import a bank statement' : 'Pick a statement'}</Heading>
      <Intro>
        {importing
          ? 'Pick an Excel or CSV statement downloaded from your bank. Rose reads it on this phone and keeps only the transactions, never the file.'
          : 'Pick an Excel or CSV statement from the bank this template is for. Rose learns the layout from it on this phone; nothing is imported.'}
      </Intro>
      {importing ? (
        <Surface
          tone='inset'
          dashed
          radius='lg'
          style={styles.dropZone}
        >
          <Icon
            icon={FileUp}
            color='brandLink'
            size={DROP_ZONE_ICON_SIZE}
          />
          <Text
            variant='title'
            align='center'
          >
            Choose an Excel or CSV file
          </Text>
          <Text
            variant='meta'
            tone='subtle'
          >
            .xls · .xlsx · .csv
          </Text>
          <Button
            testID='import-choose-file'
            label='Choose file'
            fullWidth
            onPress={actions.onChooseFile}
            style={styles.chooseFile}
          />
        </Surface>
      ) : (
        // 50: a template only needs a file to learn from, so the button stands alone.
        <Button
          testID='import-choose-file'
          label='Choose file'
          fullWidth
          onPress={actions.onChooseFile}
        />
      )}
      {notice ? (
        <Text
          testID='import-notice'
          variant='caption'
          tone='danger'
          accessibilityLiveRegion='polite'
        >
          {notice}
        </Text>
      ) : null}
      <View style={styles.links}>
        <TextButton
          testID='import-browse'
          icon={FolderOpen}
          label='Can’t select your file? Browse all files'
          onPress={actions.onBrowseAllFiles}
        />
        {importing ? (
          <>
            <TextButton
              testID='import-past'
              icon={History}
              label='Past imports'
              onPress={actions.onPastImports}
            />
            <TextButton
              testID='import-templates'
              icon={Sheet}
              label='Statement templates'
              onPress={actions.onTemplates}
            />
          </>
        ) : null}
      </View>
    </>
  )
}

function passwordForm(
  fileName: string,
  wrong: boolean,
  actions: ImportActions,
  local: LocalForms,
  autoFocus: boolean
): Body {
  const { password, setPassword } = local
  const open = () => {
    if (password) actions.onSubmitPassword(password)
  }
  return {
    content: (
      <>
        <Heading>Password needed</Heading>
        <Intro>
          <Text
            variant='caption'
            weight='medium'
          >
            {fileName}
          </Text>{' '}
          is password-protected. Rose uses the password only to open the file and does not keep it.
        </Intro>
        <TextField
          testID='import-password'
          label='Password'
          leadingIcon={Lock}
          secureTextEntry
          autoFocus={autoFocus}
          autoCapitalize='none'
          autoCorrect={false}
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={open}
          returnKeyType='go'
          hint='Often your customer ID or date of birth, as the bank set it.'
          error={wrong ? 'That password is not correct.' : undefined}
        />
      </>
    ),
    footer: {
      secondary: { testID: 'import-password-cancel', label: 'Cancel', onPress: actions.onStartAgain },
      primary: { testID: 'import-open', label: 'Open', disabled: !password, onPress: open },
    },
  }
}

function whichForm(
  file: ImportFile,
  templates: RadioOption<string>[],
  actions: ImportActions,
  local: LocalForms
): Body {
  const { chosen, setChosen } = local
  return {
    content: (
      <>
        <Heading>Which statement is this?</Heading>
        <Intro>More than one template can read this file. Pick the bank account it came from.</Intro>
        <FileChip
          testID='import-file'
          name={file.name}
          detail={file.detail}
        />
        <RadioList
          testID='import-template'
          options={templates}
          value={chosen ?? templates[0]?.value ?? null}
          onChange={setChosen}
          accessibilityLabel='Template'
        />
        <TextButton
          testID='import-new-template'
          icon={Plus}
          label='None of these? Make a new template'
          onPress={actions.onMakeTemplate}
        />
      </>
    ),
    footer: {
      primary: {
        testID: 'import-next',
        label: 'Next',
        disabled: templates.length === 0,
        onPress: () => actions.onChooseTemplate(chosen ?? templates[0].value),
      },
    },
  }
}

function beforeNote(counts: ImportCounts): string {
  if (counts.toReview > 0) {
    return 'New ones are added. Ones already in Rose are skipped. Review the possible duplicates first.'
  }
  if (counts.new === 0) return 'Nothing new: every row of this statement is already in Rose.'
  return 'New ones are added. Ones already in Rose are skipped.'
}

function body(step: ImportViewStep, props: ImportStatementViewProps, local: LocalForms): Body {
  const { actions, mode = 'import', quickCategories, allCategories, animate = true } = props
  switch (step.kind) {
    case 'start':
      return {
        content: (
          <Start
            notice={step.notice}
            mode={mode}
            actions={actions}
          />
        ),
      }

    case 'working':
      return {
        content: (
          <>
            {step.file ? (
              <FileChip
                testID='import-file'
                name={step.file.name}
                detail={step.file.detail}
              />
            ) : null}
            <ProgressSteps
              testID='import-progress'
              animate={animate}
              current={step.stage}
              steps={[
                { label: 'Reading statement' },
                {
                  label: 'Checking for duplicates',
                  detail: 'Comparing the statement with the transactions Rose already has…',
                },
                { label: 'Importing', detail: 'Adding the new transactions…' },
              ]}
            />
            <ProgressBar value={STAGE_PROGRESS[step.stage]} />
            <Text
              variant='meta'
              tone='muted'
              paragraph
            >
              {step.stage === 2
                ? 'Importing takes a few seconds. Back works again when it is done.'
                : 'You can leave this screen. Back stops the import before anything is added.'}
            </Text>
          </>
        ),
        footer: {
          primary: {
            testID: 'import-cancel',
            label: 'Cancel',
            kind: 'secondary',
            disabled: step.stage === 2,
            onPress: actions.onCancel,
          },
        },
      }

    case 'password':
      return passwordForm(step.fileName, step.wrong, actions, local, animate)

    case 'cant-open':
      return {
        content: (
          <>
            <EmptyState
              testID='import-cant-open'
              icon={Lock}
              title='Rose can’t open this file'
              text='This file uses a kind of password protection Rose can’t open. Open it in Excel or your bank’s app, save a copy without the password, and import that copy.'
              style={styles.panel}
            />
            <FileChip
              testID='import-file'
              name={step.file.name}
              detail={step.file.detail}
            />
          </>
        ),
        footer: {
          primary: { testID: 'import-another', label: 'Choose another file', onPress: actions.onChooseAnother },
        },
      }

    case 'which':
      return whichForm(step.file, step.templates, actions, local)

    case 'before': {
      const { counts } = step
      return {
        content: (
          <>
            <Heading>Before importing</Heading>
            {step.changed ? (
              <Changed>
                Transactions changed while importing, so these numbers are new. Check them and import again.
              </Changed>
            ) : null}
            <KeyValueList
              testID='import-details'
              items={step.details}
            />
            <CountList
              testID='import-counts'
              rows={[
                { label: 'New', value: counts.new, tone: 'brand' },
                { label: 'Already in Rose', value: counts.alreadyInRose, tone: 'neutral' },
                {
                  label: 'Possible duplicates to review',
                  value: counts.toReview,
                  tone: counts.toReview > 0 ? 'warning' : 'neutral',
                },
              ]}
            />
            <Text
              variant='caption'
              tone='muted'
              paragraph
            >
              {beforeNote(counts)}
            </Text>
          </>
        ),
        footer: {
          secondary: { testID: 'import-before-cancel', label: 'Cancel', onPress: actions.onStartAgain },
          primary: {
            testID: 'import-continue',
            label: counts.toReview > 0 ? `Review ${counts.toReview}` : `Import ${counts.new}`,
            onPress: actions.onContinue,
          },
        },
      }
    }

    case 'duplicates': {
      const added = step.pairs.filter((pair) => pair.different).length
      return {
        content: (
          <>
            <Heading>Already in Rose?</Heading>
            {step.changed ? <Changed>Transactions changed while importing. Check these again.</Changed> : null}
            <Intro>
              These statement rows look like transactions Rose already has. Each counts as the same transaction unless
              you mark it as different.
            </Intro>
            {step.pairs.map((pair) => (
              <DuplicateCard
                key={pair.position}
                testID={`import-pair-${pair.position}`}
                statement={pair.statement}
                existing={pair.existing}
                different={pair.different}
                onChange={(different) => actions.onSetDifferent(pair.position, different)}
              />
            ))}
          </>
        ),
        footer: {
          primary: {
            testID: 'import-confirm',
            label: added === 0 ? 'Confirm all and import' : `Import, adding ${added} as new`,
            onPress: actions.onConfirmDuplicates,
          },
        },
      }
    }

    case 'merchants':
      return {
        content: (
          <>
            <Heading>New merchants</Heading>
            <Intro>Give each a category once: its transactions get it, and so do its next imports.</Intro>
            {step.merchants.map((merchant, index) => (
              <MerchantCard
                key={index}
                testID={`import-merchant-${index}`}
                {...merchant}
                categories={quickCategories}
                allCategories={allCategories}
                onRename={(name) => actions.onRenameMerchant(index, name)}
                onCategorize={(name) => actions.onCategorizeMerchant(index, name)}
                onMerge={() => actions.onMergeMerchant(index)}
              />
            ))}
          </>
        ),
        footer: { primary: { testID: 'import-merchants-done', label: 'Done', onPress: actions.onFinishMerchants } },
      }

    case 'done': {
      const done = { testID: 'import-done', label: 'Done', onPress: actions.onDone }
      return {
        content: (
          <>
            <EmptyState
              testID='import-done-panel'
              icon={Check}
              tone='positive'
              title={step.added === 0 ? 'Nothing new' : 'Statement imported'}
              text={step.subtitle}
              style={styles.panel}
            />
            <CountList
              testID='import-done-counts'
              rows={[
                { label: 'Added', value: step.added, tone: 'brand' },
                { label: 'Already in Rose', value: step.alreadyInRose, tone: 'neutral' },
              ]}
            />
            {step.separated > 0 ? (
              <View style={styles.note}>
                <Icon
                  icon={Info}
                  color='textMuted'
                  size={NOTE_ICON_SIZE}
                />
                <Text
                  variant='caption'
                  tone='muted'
                  style={styles.noteText}
                >
                  {step.separated === 1
                    ? '1 you marked as different was added as new.'
                    : `${step.separated} you marked as different were added as new.`}
                </Text>
              </View>
            ) : null}
          </>
        ),
        footer: step.monthLabel
          ? {
              secondary: { ...done, kind: 'secondary' },
              primary: { testID: 'import-see-month', label: `See ${step.monthLabel}`, onPress: actions.onOpenMonth },
            }
          : { primary: done },
      }
    }

    case 'failed':
      return {
        content: (
          <>
            <EmptyState
              testID='import-failed'
              icon={TriangleAlert}
              tone='warning'
              title='Couldn’t import this statement'
              text={step.message}
              style={styles.panel}
            />
            {step.file ? (
              <FileChip
                testID='import-file'
                name={step.file.name}
                detail={step.file.detail}
              />
            ) : null}
            {step.canEditTemplate ? (
              <TextButton
                testID='import-edit-template'
                icon={Pencil}
                label='Edit the template'
                onPress={actions.onEditTemplate}
                style={styles.centred}
              />
            ) : null}
          </>
        ),
        footer: {
          primary: { testID: 'import-another', label: 'Choose another file', onPress: actions.onChooseAnother },
        },
      }

    case 'builder':
      return { content: <TemplateBuilderView {...step.builder} /> }
  }
}

/** What the user typed or chose on the step shown: the password, and the template picked (null: the first). */
interface LocalForms {
  password: string
  setPassword: (password: string) => void
  chosen: string | null
  setChosen: (templateId: string) => void
}

/**
 * The statement import flow (DESIGN_SPEC §6.2): one screen whose body changes step by step, under one app bar.
 * Takes the step and its data; the screen runs the import.
 */
export function ImportStatementView(props: ImportStatementViewProps) {
  const { step, mode = 'import', actions, testID = 'import' } = props
  // Keyed by step, so a form's own state starts again when its step comes back. The footer rises with the keyboard.
  return (
    <KeyboardAvoidingView
      testID={testID}
      behavior='padding'
      style={styles.container}
    >
      <AppBar
        title={TITLES[mode]}
        onBack={actions.onBack}
      />
      <StepBody
        key={step.kind}
        {...props}
      />
    </KeyboardAvoidingView>
  )
}

function StepBody(props: ImportStatementViewProps) {
  const { step } = props
  const [password, setPassword] = useState('')
  const [chosen, setChosen] = useState<string | null>(null)
  // The footer rises with the keyboard, so a focused field keeps its room above the footer.
  const [footerHeight, setFooterHeight] = useState(0)
  const { content, footer } = body(step, props, { password, setPassword, chosen, setChosen })
  if (step.kind === 'builder') return <View style={styles.builder}>{content}</View>

  return (
    <>
      <KeyboardAwareScrollView
        testID={`import-step-${step.kind}`}
        keyboardShouldPersistTaps='handled'
        // A focused field stays above the keyboard and the footer, with room under it for its close match or line.
        bottomOffset={KEYBOARD_ROOM + footerHeight}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        style={styles.scroll}
      >
        {content}
        {/* A footer keeps toasts above itself, off the content. */}
        {footer ? null : <ToastRoom />}
      </KeyboardAwareScrollView>
      {footer ? (
        <View onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}>
          <FooterActionBar {...footer} />
        </View>
      ) : null}
    </>
  )
}
