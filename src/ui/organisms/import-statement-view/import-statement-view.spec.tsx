import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { ImportStatementView, type ImportActions, type ImportViewStep } from './import-statement-view'
import * as stories from './import-statement-view.stories'
import { NOOP_ACTIONS } from './import-statement-view.stories'

const all = composeStories(stories)

function actions(): jest.Mocked<ImportActions> {
  return Object.fromEntries(Object.keys(NOOP_ACTIONS).map((key) => [key, jest.fn()])) as never
}

async function show(step: ImportViewStep, mode?: 'import' | 'new-template' | 'edit-template') {
  const a = actions()
  const view = await render(
    <ImportStatementView
      step={step}
      mode={mode}
      quickCategories={[]}
      allCategories={[]}
      actions={a}
      animate={false}
    />
  )
  return { a, ...view }
}

function enabled(testID: string): boolean {
  return !screen.getByTestId(testID).props.accessibilityState?.disabled
}

describe('ImportStatementView', () => {
  it('has one app bar, "Import a statement", whose Back goes by the step', async () => {
    const { a } = await show({ kind: 'merchants', merchants: [] })

    expect(screen.getByText('Import a statement')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Back'))
    expect(a.onBack).toHaveBeenCalled()
  })

  it('titles the flow from Statement templates by what it does', async () => {
    const { a } = await show({ kind: 'start', notice: null }, 'new-template')
    expect(screen.getByText('New template')).toBeTruthy()
    expect(screen.getByText('Pick a statement')).toBeTruthy()
    expect(screen.queryByTestId('import-past')).toBeNull()
    expect(screen.queryByTestId('import-templates')).toBeNull()
    // 50: the button alone, without the drop zone of an import
    expect(screen.queryByText('Choose an Excel or CSV file')).toBeNull()
    await fireEvent.press(screen.getByTestId('import-choose-file'))
    await fireEvent.press(screen.getByTestId('import-browse'))
    expect(a.onChooseFile).toHaveBeenCalledTimes(1)
    expect(a.onBrowseAllFiles).toHaveBeenCalledTimes(1)
  })

  it('starts with a file to choose and three links', async () => {
    const { a } = await show({ kind: 'start', notice: 'notes.pdf is not an Excel or CSV file.' })

    expect(screen.getByText('notes.pdf is not an Excel or CSV file.')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('import-choose-file'))
    await fireEvent.press(screen.getByTestId('import-browse'))
    await fireEvent.press(screen.getByTestId('import-past'))
    await fireEvent.press(screen.getByTestId('import-templates'))
    expect(a.onChooseFile).toHaveBeenCalled()
    expect(a.onBrowseAllFiles).toHaveBeenCalled()
    expect(a.onPastImports).toHaveBeenCalled()
    expect(a.onTemplates).toHaveBeenCalled()
  })

  it('works through three steps with the file chip, and Cancel stops it until importing', async () => {
    const file = { name: 'may.xlsx', detail: 'Excel · 38 rows' }
    const { a, rerender } = await show({ kind: 'working', stage: 1, file })

    expect(screen.getByLabelText('may.xlsx, Excel · 38 rows')).toBeTruthy()
    expect(screen.getByLabelText('Reading statement, done')).toBeTruthy()
    expect(screen.getByLabelText('Checking for duplicates, in progress')).toBeTruthy()
    expect(screen.getByLabelText('Importing, to do')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('import-cancel'))
    expect(a.onCancel).toHaveBeenCalled()

    await rerender(
      <ImportStatementView
        step={{ kind: 'working', stage: 2, file }}
        quickCategories={[]}
        allCategories={[]}
        actions={a}
      />
    )
    expect(enabled('import-cancel')).toBe(false)
    expect(screen.getByText('Importing takes a few seconds. Back works again when it is done.')).toBeTruthy()
  })

  it('opens a protected file only once a password is typed, and says when it was wrong', async () => {
    const { a } = await show({ kind: 'password', fileName: 'secret.xlsx', wrong: true })

    expect(screen.getByText('That password is not correct.')).toBeTruthy()
    expect(enabled('import-open')).toBe(false)

    await fireEvent.changeText(screen.getByTestId('import-password'), 'hunter2')
    expect(enabled('import-open')).toBe(true)
    await fireEvent.press(screen.getByTestId('import-open'))
    expect(a.onSubmitPassword).toHaveBeenCalledWith('hunter2')

    await fireEvent.press(screen.getByTestId('import-password-cancel'))
    expect(a.onStartAgain).toHaveBeenCalled()
  })

  it('shows the hint under the password field until a password is wrong', async () => {
    await show({ kind: 'password', fileName: 'secret.xlsx', wrong: false })
    expect(screen.getByText('Often your customer ID or date of birth, as the bank set it.')).toBeTruthy()
    expect(screen.queryByText('That password is not correct.')).toBeNull()
  })

  it('sends a file it cannot open back to the start', async () => {
    const { a } = await show({ kind: 'cant-open', file: { name: 'x.xls', detail: 'Excel · protected' } })

    expect(screen.getByText('Rose can’t open this file')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('import-another'))
    expect(a.onChooseAnother).toHaveBeenCalled()
  })

  it('asks which template reads the file, the first chosen, or makes a new one', async () => {
    const templates = [
      { value: '7', label: 'Mine', detail: 'Your template' },
      { value: 'hdfc-savings', label: 'HDFC savings account', detail: 'Built in' },
    ]
    const { a } = await show({ kind: 'which', file: { name: 'x.xlsx', detail: 'Excel' }, templates })

    await fireEvent.press(screen.getByTestId('import-next'))
    expect(a.onChooseTemplate).toHaveBeenLastCalledWith('7')
    await fireEvent.press(screen.getByTestId('import-template-hdfc-savings'))
    await fireEvent.press(screen.getByTestId('import-next'))
    expect(a.onChooseTemplate).toHaveBeenLastCalledWith('hdfc-savings')
    await fireEvent.press(screen.getByTestId('import-new-template'))
    expect(a.onMakeTemplate).toHaveBeenCalled()
  })

  it.each([
    [{ new: 29, alreadyInRose: 10, toReview: 2 }, 'Review 2', 'Review the possible duplicates first.'],
    [{ new: 29, alreadyInRose: 10, toReview: 0 }, 'Import 29', 'New ones are added. Ones already in Rose are skipped.'],
    [
      { new: 0, alreadyInRose: 39, toReview: 0 },
      'Import 0',
      'Nothing new: every row of this statement is already in Rose.',
    ],
  ])('before importing %o, offers %s', async (counts, label, note) => {
    const { a } = await show({ kind: 'before', details: [{ label: 'File', value: 'x.xlsx' }], counts, changed: false })

    expect(screen.getByLabelText('File, x.xlsx')).toBeTruthy()
    expect(screen.getByLabelText(`New, ${counts.new}`)).toBeTruthy()
    expect(screen.getByText(new RegExp(note.replace(/[.]/g, '\\.')))).toBeTruthy()
    expect(screen.getByText(label)).toBeTruthy()
    await fireEvent.press(screen.getByTestId('import-continue'))
    expect(a.onContinue).toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('import-before-cancel'))
    expect(a.onStartAgain).toHaveBeenCalled()
    expect(screen.queryByTestId('import-changed')).toBeNull()
  })

  it('says when the numbers changed while importing', async () => {
    await show({ kind: 'before', details: [], counts: { new: 1, alreadyInRose: 0, toReview: 0 }, changed: true })
    expect(screen.getByTestId('import-changed')).toBeTruthy()
  })

  it('names the import button after the pairs marked different', async () => {
    const pair = all.Duplicates.args.step!
    if (pair.kind !== 'duplicates') throw new Error('expected pairs')
    const { a, rerender } = await show(pair)

    expect(screen.getByText('Confirm all and import')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('import-pair-9-different'))
    expect(a.onSetDifferent).toHaveBeenCalledWith(9, true)

    await rerender(
      <ImportStatementView
        step={{ ...pair, pairs: pair.pairs.map((entry) => ({ ...entry, different: true })) }}
        quickCategories={[]}
        allCategories={[]}
        actions={a}
      />
    )
    expect(screen.getByText('Import, adding 2 as new')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('import-confirm'))
    expect(a.onConfirmDuplicates).toHaveBeenCalled()
  })

  it('passes each merchant change with its place in the list', async () => {
    const merchants = [
      { name: 'A', transactionCount: 1, total: 1, categoryName: null, suggestion: null, mergedInto: null },
      { name: 'B', transactionCount: 1, total: 1, categoryName: null, suggestion: 'Bee', mergedInto: null },
    ]
    const a = actions()
    a.onCategorizeMerchant.mockResolvedValue()
    a.onMergeMerchant.mockResolvedValue()
    await render(
      <ImportStatementView
        step={{ kind: 'merchants', merchants }}
        quickCategories={[{ name: 'Bills', look: { kind: 'letter', letter: 'B', slot: 3 } }]}
        allCategories={[{ name: 'Bills', look: { kind: 'letter', letter: 'B', slot: 3 } }]}
        actions={a}
      />
    )

    await fireEvent.press(screen.getByTestId('import-merchant-1-category-Bills'))
    expect(a.onCategorizeMerchant).toHaveBeenCalledWith(1, 'Bills')
    await fireEvent.press(screen.getByTestId('import-merchant-1-merge'))
    expect(a.onMergeMerchant).toHaveBeenCalledWith(1)
    await fireEvent.press(screen.getByTestId('import-merchants-done'))
    expect(a.onFinishMerchants).toHaveBeenCalled()
  })

  it('ends with the counts, a note for the ones marked different, Done and the month', async () => {
    const { a } = await show({
      kind: 'done',
      subtitle: 'Mine · 1 – 14 Dec 2026',
      added: 30,
      alreadyInRose: 11,
      separated: 2,
      monthLabel: 'December 2026',
    })

    expect(screen.getByText('Statement imported')).toBeTruthy()
    expect(screen.getByLabelText('Added, 30')).toBeTruthy()
    expect(screen.getByText('2 you marked as different were added as new.')).toBeTruthy()
    await fireEvent.press(screen.getByText('See December 2026'))
    expect(a.onOpenMonth).toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('import-done'))
    expect(a.onDone).toHaveBeenCalled()
  })

  it('says when nothing was added, with no month to see', async () => {
    await show({ kind: 'done', subtitle: 'x', added: 0, alreadyInRose: 0, separated: 0, monthLabel: null })

    expect(screen.getByText('Nothing new')).toBeTruthy()
    expect(screen.queryByTestId('import-see-month')).toBeNull()
    expect(screen.queryByText(/marked as different/)).toBeNull()
  })

  it('offers to edit the template only when one could not read the file', async () => {
    const failed: ImportViewStep = { kind: 'failed', file: null, message: 'Why', canEditTemplate: true }
    const { a, rerender } = await show(failed)

    expect(screen.getByText('Why')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('import-edit-template'))
    expect(a.onEditTemplate).toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('import-another'))
    expect(a.onChooseAnother).toHaveBeenCalled()

    await rerender(
      <ImportStatementView
        step={{ ...failed, canEditTemplate: false }}
        quickCategories={[]}
        allCategories={[]}
        actions={a}
      />
    )
    expect(screen.queryByTestId('import-edit-template')).toBeNull()
  })

  it.each(Object.entries(all))('renders the %s story', async (_, Story) => {
    await render(<Story />)
    expect(screen.getByTestId('import')).toBeTruthy()
  })
})
