import { getDrizzleDb } from '@/services/database/db'
import {
  categorizeMerchant,
  mergeMerchantInto,
  merchantReviewItems,
  renameMerchant,
  type MerchantReviewItem,
  type MerchantReviewUpdate,
  type MerchantSuggestionOption,
} from '@/services/statement-import/import-merchant-review'
import {
  commitStatementImport,
  planStatementImport,
  type StatementImportInput,
  type StatementImportPlan,
  type StatementImportReport,
} from '@/services/statement-import/import-statement'
import {
  pickStatementFile,
  readStatementFile,
  type PickedStatementFile,
} from '@/services/statement-import/pick-statement-file'
import { prepareStatement } from '@/services/statement-import/prepare-statement'
import { carryReviewAnswers, getReviewPairs, type ReviewPair } from '@/services/statement-import/review-pairs'
import {
  listStatementTemplates,
  loadKnownHeadings,
  loadStatementTemplates,
  saveUserTemplate,
} from '@/services/statement-import/statement-templates'
import { encryptText } from '@/utils/crypto/secure-text'
import {
  initTemplateBuilder,
  templateBuilderReducer,
  type TemplateBuilderAction,
  type TemplateBuilderState,
} from '@/utils/statement-template-builder/template-builder-state'
import { parseStatementRows } from '@/utils/statement/parse-statement-rows'
import { defaultTemplates } from '@/utils/statement/default-templates'
import type { StatementCell, StatementParseError, StatementTemplate } from '@/utils/statement/types'
import { readStatementSheet } from '@/utils/statement-file/read-statement-sheet'
import type { StatementFileError } from '@/utils/statement-file/types'
import { quickStatementCrypto } from '@/utils/statement-file/quick-statement-crypto'
import { create } from 'zustand'

/** built-in: one of the app's own. copy: the user's copy of one, which replaces it. own: one the user made. */
export type TemplateOrigin = 'built-in' | 'copy' | 'own'

export interface TemplateOption {
  id: string
  name: string
  bank: string | null
  origin: TemplateOrigin
}

/** What a template built in the flow is saved over. */
export interface TemplateTarget {
  /** The template being edited, or null for a new one. */
  base: StatementTemplate | null
  /** Row to update. Null saves a new row: a new template, or the user's copy of a default. */
  rowId: number | null
}

/** import: import a statement, building a template first if none fits. template: only build or edit a template. */
export type StatementFlowPurpose = 'import' | 'template'

export type StatementImportStep =
  /** Start: pick a file. `notice` says why the last file was not used. */
  | { kind: 'pick'; notice: string | null }
  | { kind: 'reading' }
  | { kind: 'password'; wrongPassword: boolean }
  /** Encrypted in a way the reader cannot decrypt: the user removes the password. */
  | { kind: 'unsupported-encryption' }
  | { kind: 'choose-template'; templates: TemplateOption[] }
  /**
   * Build a template from `sheetRows`: no template fits the file, or the user is creating or editing one.
   * `startAt: 'columns'` opens the builder at its columns step, to fix the template that failed.
   */
  | { kind: 'build-template'; startAt?: 'columns' }
  | { kind: 'planning' }
  /** `changed`: the ledger changed while importing, and this is the new plan. */
  | { kind: 'summary'; changed: boolean }
  | { kind: 'review'; changed: boolean }
  | { kind: 'importing' }
  | { kind: 'merchants' }
  | { kind: 'done' }
  /** `templateId`: the template that could not read the file, which the user can edit. */
  | { kind: 'error'; message: string; templateId?: string }

interface StatementImportState {
  step: StatementImportStep
  purpose: StatementFlowPurpose
  file: PickedStatementFile | null
  /** The file's first sheet, while a template is built from it. */
  sheetRows: StatementCell[][] | null
  templateTarget: TemplateTarget | null
  /** The template builder's marks, on the build-template step. Back steps through it, so it lives here. */
  builder: TemplateBuilderState | null
  plan: StatementImportPlan | null
  reviewPairs: ReviewPair[]
  /** Positions in plan.rows of reviewed pairs the user marked as different transactions. */
  separate: number[]
  report: StatementImportReport | null
  merchants: MerchantReviewItem[]
  /** Transactions read from the file, once known. */
  rowCount: number | null

  /**
   * Pick a statement. With `template`, the file is only used to build a template: a new
   * one (templateId null) or the one with that id. Editing a default saves the user's copy.
   */
  pickFile(options?: { anyType?: boolean; template?: { templateId: string | null } }): Promise<void>
  submitPassword(password: string): Promise<void>
  chooseTemplate(templateId: string): Promise<void>
  /** None of the templates that fit is right: build a new one from the same file. */
  buildNewTemplate(): Promise<void>
  /** From the error step: open the template that could not read the file at its columns step. */
  editFailedTemplate(): Promise<void>
  /** A change in the template builder: a row chosen, a role marked, a step taken. */
  updateBuilder(action: TemplateBuilderAction): void
  /** Stop while reading or checking, back to the start. Nothing is added. Ignored while importing. */
  cancel(): void
  /**
   * Save the template built on the build-template step. Importing, it then reads the file
   * with it and plans the import: 'importing'. Otherwise the flow is over: 'saved'.
   */
  saveTemplate(template: StatementTemplate): Promise<'importing' | 'saved' | 'failed'>
  /** From the summary: review the possible duplicates, or import when there are none. */
  continueFromSummary(): Promise<'committed' | 'stale' | 'review' | 'failed'>
  setSeparate(position: number, separate: boolean): void
  /** From the review back to the summary, keeping the answers. */
  backToSummary(): void
  /** Import with the review answers. */
  commit(): Promise<'committed' | 'stale' | 'failed'>
  categorize(index: number, categoryName: string): Promise<void>
  merge(index: number, into: MerchantSuggestionOption): Promise<void>
  rename(index: number, name: string): Promise<void>
  finishMerchantReview(): void
  reset(): void
}

// Kept outside the store, never in state: the file's bytes and the password, only until
// the statement is parsed.
let pending: { bytes: Uint8Array; password?: string } | null = null
// Each pick starts a run; reset and cancel start another, so work still running for the old one stops
// at its next step and changes nothing.
let run = 0

const INITIAL = {
  step: { kind: 'pick', notice: null } as StatementImportStep,
  purpose: 'import' as StatementFlowPurpose,
  file: null,
  sheetRows: null,
  templateTarget: null,
  builder: null as TemplateBuilderState | null,
  plan: null,
  reviewPairs: [],
  separate: [],
  report: null,
  merchants: [],
  rowCount: null,
}

/** Let the screen draw the step that was just set before blocking the JS thread. */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
}

const UNREADABLE =
  'Rose couldn’t read this file as a bank statement, so it stopped before adding anything. Check that it is the Excel or CSV file from your bank, or choose another one.'
const FAILED =
  'Something went wrong, so Rose stopped before adding anything. Try the file again, or choose another one.'
const TEMPLATE_GONE = 'This template no longer exists.'

/** Why a template could not read the file. */
function parseErrorMessage(template: StatementTemplate, error: StatementParseError): string {
  if (error.code === 'header-not-found') {
    return `Rose couldn’t find the columns of ${template.name} in this file, so it stopped before adding anything. Edit the template, or choose another file.`
  }
  return `The template ${template.name} is missing something it needs, so Rose stopped before adding anything. Edit the template, or choose another file.`
}

function templateOrigin(template: StatementTemplate): TemplateOrigin {
  if (defaultTemplates.some((builtIn) => builtIn.id === template.id)) return 'built-in'
  return template.copyOf ? 'copy' : 'own'
}

/** The template a template-mode pick builds over: a new one, the user's own, or a copy of a default. */
async function resolveTemplateTarget(templateId: string | null): Promise<TemplateTarget | null> {
  if (templateId === null) return { base: null, rowId: null }
  const { user, defaults } = await listStatementTemplates(getDrizzleDb())
  const own = user.find((entry) => entry.template.id === templateId)
  if (own) return { base: own.template, rowId: own.rowId }
  const builtIn = defaults.find((entry) => entry.template.id === templateId)
  return builtIn ? { base: builtIn.template, rowId: null } : null
}

/** A copy of a default remembers the default it replaces; a copy edited again keeps it. */
function copyOfFor(target: TemplateTarget): string | undefined {
  if (!target.base) return undefined
  return target.rowId === null ? target.base.id : target.base.copyOf
}

export const useStatementImportStore = create<StatementImportState>()((set, get) => {
  function fileError(error: StatementFileError): void {
    if (error.code === 'password-required') return set({ step: { kind: 'password', wrongPassword: false } })
    if (error.code === 'wrong-password') return set({ step: { kind: 'password', wrongPassword: true } })
    pending = null
    if (error.code === 'unsupported-encryption') return set({ step: { kind: 'unsupported-encryption' } })
    set({ step: { kind: 'error', message: UNREADABLE } })
  }

  /** The file's first sheet, read from the pending bytes, or null after a file error was shown. */
  async function readFirstSheet(id: number): Promise<StatementCell[][] | null> {
    if (!pending) return null
    const sheet = await readStatementSheet(pending.bytes, { crypto: quickStatementCrypto, password: pending.password })
    if (id !== run) return null
    if (!sheet.ok) {
      fileError(sheet.error)
      return null
    }
    return sheet.rows
  }

  /** Read the first sheet to build a template from, without detecting or parsing. */
  async function readSheetForTemplate(id: number, templateTarget?: TemplateTarget): Promise<void> {
    const rows = await readFirstSheet(id)
    if (!rows) return
    pending = null
    const known = await loadKnownHeadings(getDrizzleDb())
    if (id !== run) return
    const target = templateTarget ?? get().templateTarget
    set({
      sheetRows: rows,
      step: { kind: 'build-template' },
      builder: initTemplateBuilder(rows, target?.base ?? null, 'header', known),
      ...(templateTarget ? { templateTarget } : {}),
    })
  }

  async function prepare(id: number, options: { templateId?: string } = {}): Promise<void> {
    const { file } = get()
    if (!pending || !file) return
    set({ step: { kind: 'reading' } })
    await nextFrame()
    if (id !== run) return
    if (get().purpose === 'template') return readSheetForTemplate(id)

    const templates = await loadStatementTemplates(getDrizzleDb())
    if (id !== run || !pending) return
    const result = await prepareStatement({
      bytes: pending.bytes,
      fileName: file.name,
      crypto: quickStatementCrypto,
      templates,
      password: pending.password,
      templateId: options.templateId,
    })
    if (id !== run) return

    switch (result.status) {
      case 'ready':
        pending = null
        return plan(id, result.input)
      case 'file-error':
        return fileError(result.error)
      case 'several-templates':
        return set({
          step: {
            kind: 'choose-template',
            templates: result.matches.map(({ template }) => ({
              id: template.id,
              name: template.name,
              bank: template.bank ?? null,
              origin: templateOrigin(template),
            })),
          },
        })
      case 'no-template': {
        // The sheet is all the builder needs; the file and password are dropped now
        pending = null
        const known = await loadKnownHeadings(getDrizzleDb())
        if (id !== run) return
        return set({
          sheetRows: result.rows,
          templateTarget: { base: null, rowId: null },
          step: { kind: 'build-template' },
          builder: initTemplateBuilder(result.rows, null, 'header', known),
        })
      }
      case 'unknown-template':
        pending = null
        return set({ step: { kind: 'error', message: TEMPLATE_GONE } })
      case 'parse-error': {
        // The first sheet stays, so the user can fix the template from it
        const rows = await readFirstSheet(id)
        if (!rows) return
        pending = null
        return set({
          sheetRows: rows,
          step: {
            kind: 'error',
            message: parseErrorMessage(result.template, result.error),
            templateId: result.template.id,
          },
        })
      }
    }
  }

  async function plan(id: number, input: StatementImportInput): Promise<void> {
    set({ step: { kind: 'planning' }, rowCount: input.rows.length })
    await nextFrame()
    if (id !== run) return
    const db = getDrizzleDb()
    const planned = await planStatementImport(db, input)
    const reviewPairs = await getReviewPairs(db, planned)
    if (id !== run) return
    set({
      plan: planned,
      reviewPairs,
      separate: [],
      step: { kind: 'summary', changed: false },
    })
  }

  async function guard<T>(action: () => Promise<T>, failed: T): Promise<T> {
    const id = run
    try {
      return await action()
    } catch (error) {
      console.warn('Statement import failed', error)
      if (id !== run) return failed
      pending = null
      set({ step: { kind: 'error', message: FAILED } })
      return failed
    }
  }

  /**
   * Apply what an action left the merchant as. Items merged into the same merchant (or
   * into each other) show the same merchant, so they all take its name and category.
   */
  function updateMerchant(index: number, update: MerchantReviewUpdate): void {
    set((state) => {
      const previousId = state.merchants[index]?.merchantId
      return {
        merchants: state.merchants.map((item, position) => {
          if (position === index) {
            const merged = update.mergedInto !== null && item.mergedInto === null
            return { ...item, ...update, suggestions: merged ? [] : item.suggestions }
          }
          if (item.merchantId === previousId || item.merchantId === update.merchantId) {
            return { ...item, merchantId: update.merchantId, name: update.name, categoryName: update.categoryName }
          }
          return item
        }),
      }
    })
  }

  return {
    ...INITIAL,

    pickFile: (options = {}) => {
      // A pick starts a new run, before the guard notes which run it belongs to
      const id = ++run
      return guard(async () => {
        const picked = await pickStatementFile({ anyType: options.anyType })
        if (picked.kind === 'cancelled') return
        if (picked.kind === 'not-a-statement') {
          return set({ step: { kind: 'pick', notice: `${picked.name} is not an Excel or CSV file.` } })
        }

        let templateTarget: TemplateTarget | null = null
        if (options.template) {
          templateTarget = await resolveTemplateTarget(options.template.templateId)
          if (!templateTarget) return set({ step: { kind: 'error', message: TEMPLATE_GONE } })
        }
        if (id !== run) return
        set({
          ...INITIAL,
          purpose: options.template ? 'template' : 'import',
          templateTarget,
          file: picked.file,
          step: { kind: 'reading' },
        })
        await nextFrame()
        const bytes = await readStatementFile(picked.file)
        if (id !== run) return
        pending = { bytes }
        await prepare(id)
      }, undefined)
    },

    submitPassword: (password) =>
      guard(async () => {
        if (!pending) return
        pending = { ...pending, password }
        await prepare(run)
      }, undefined),

    chooseTemplate: (templateId) => guard(() => prepare(run, { templateId }), undefined),

    buildNewTemplate: () =>
      guard(async () => {
        if (!pending) return
        const id = run
        set({ step: { kind: 'reading' } })
        await nextFrame()
        if (id !== run) return
        await readSheetForTemplate(id, { base: null, rowId: null })
      }, undefined),

    editFailedTemplate: () =>
      guard(async () => {
        const { step, sheetRows } = get()
        if (step.kind !== 'error' || !step.templateId || !sheetRows) return
        const id = run
        const templateTarget = await resolveTemplateTarget(step.templateId)
        if (id !== run) return
        if (!templateTarget) return set({ step: { kind: 'error', message: TEMPLATE_GONE } })
        const known = await loadKnownHeadings(getDrizzleDb())
        if (id !== run) return
        set({
          templateTarget,
          step: { kind: 'build-template', startAt: 'columns' },
          builder: initTemplateBuilder(sheetRows, templateTarget.base, 'columns', known),
        })
      }, undefined),

    updateBuilder: (action) => {
      const { builder } = get()
      if (builder) set({ builder: templateBuilderReducer(builder, action) })
    },

    cancel: () => {
      const { kind } = get().step
      if (kind === 'importing') return
      get().reset()
    },

    saveTemplate: (template) =>
      guard(async () => {
        const { templateTarget, sheetRows, purpose, file } = get()
        if (!templateTarget || !sheetRows || !file) return 'failed' as const
        const id = run

        // An undefined copyOf is left out of the stored JSON
        const toSave = { ...template, copyOf: copyOfFor(templateTarget) }
        const saved = await saveUserTemplate(getDrizzleDb(), toSave, templateTarget.rowId)
        // Back while saving: the template is kept, but the flow stays where the user went
        if (id !== run) return 'failed' as const
        if (purpose === 'template') {
          set({ sheetRows: null })
          return 'saved' as const
        }

        const parsed = parseStatementRows(sheetRows, saved)
        if (!parsed.ok) {
          set({ step: { kind: 'error', message: parseErrorMessage(saved, parsed.error), templateId: saved.id } })
          return 'failed' as const
        }
        set({ sheetRows: null })
        await plan(id, { template: saved, fileName: file.name, rows: parsed.rows, meta: parsed.meta })
        return 'importing' as const
      }, 'failed' as const),

    continueFromSummary: async () => {
      if (get().reviewPairs.length > 0) {
        set({ step: { kind: 'review', changed: false } })
        return 'review'
      }
      return get().commit()
    },

    setSeparate: (position, separate) =>
      set((state) => ({
        separate: separate
          ? [...new Set([...state.separate, position])]
          : state.separate.filter((entry) => entry !== position),
      })),

    backToSummary: () => {
      const { step } = get()
      if (step.kind === 'review') set({ step: { kind: 'summary', changed: step.changed } })
    },

    commit: () =>
      guard(async () => {
        const { plan: planned, separate } = get()
        if (!planned) return 'failed' as const
        const id = run
        set({ step: { kind: 'importing' } })
        await nextFrame()

        const db = getDrizzleDb()
        const result = await commitStatementImport(db, planned, { separate }, { encryptNarration: encryptText })
        // The screen closed while importing: the import is kept, but nothing is shown for it
        if (id !== run) return result.status === 'stale' ? ('stale' as const) : ('committed' as const)
        if (result.status === 'stale') {
          // An SMS was saved meanwhile: plan again, keeping the answers that still apply
          const replanned = await planStatementImport(db, planned.input)
          const reviewPairs = await getReviewPairs(db, replanned)
          if (id !== run) return 'stale' as const
          set({
            plan: replanned,
            reviewPairs,
            separate: carryReviewAnswers(planned, separate, replanned),
            step: reviewPairs.length > 0 ? { kind: 'review', changed: true } : { kind: 'summary', changed: true },
          })
          return 'stale' as const
        }

        const items = merchantReviewItems(result.report)
        set({
          report: result.report,
          merchants: items,
          step: items.length > 0 ? { kind: 'merchants' } : { kind: 'done' },
        })
        return 'committed' as const
      }, 'failed' as const),

    categorize: async (index, categoryName) => {
      const item = get().merchants[index]
      if (!item) return
      updateMerchant(index, await categorizeMerchant(getDrizzleDb(), item, categoryName))
    },

    merge: async (index, into) => {
      const item = get().merchants[index]
      if (!item) return
      updateMerchant(index, await mergeMerchantInto(getDrizzleDb(), item.merchantId, into))
    },

    rename: async (index, name) => {
      const item = get().merchants[index]
      if (!item) return
      updateMerchant(index, await renameMerchant(getDrizzleDb(), item, name))
    },

    finishMerchantReview: () => set({ step: { kind: 'done' } }),

    reset: () => {
      pending = null
      run++
      set({ ...INITIAL })
    },
  }
})
