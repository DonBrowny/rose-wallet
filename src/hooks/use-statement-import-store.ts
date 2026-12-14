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
import { loadStatementTemplates } from '@/services/statement-import/statement-templates'
import { encryptText } from '@/utils/crypto/secure-text'
import { quickStatementCrypto } from '@/utils/statement-file/quick-statement-crypto'
import { create } from 'zustand'

export interface TemplateOption {
  id: string
  name: string
  bank: string | null
}

export type StatementImportStep =
  /** Start: pick a file. `notice` says why the last file was not used. */
  | { kind: 'pick'; notice: string | null }
  | { kind: 'reading' }
  | { kind: 'password'; wrongPassword: boolean }
  /** Encrypted in a way the reader cannot decrypt: the user removes the password. */
  | { kind: 'unsupported-encryption' }
  | { kind: 'choose-template'; templates: TemplateOption[] }
  /** No template matches; creating one is ticket 2.4. */
  | { kind: 'no-template' }
  | { kind: 'planning' }
  /** `changed`: the ledger changed while importing, and this is the new plan. */
  | { kind: 'summary'; changed: boolean }
  | { kind: 'review'; changed: boolean }
  | { kind: 'importing' }
  | { kind: 'merchants' }
  | { kind: 'done' }
  | { kind: 'error'; message: string }

interface StatementImportState {
  step: StatementImportStep
  file: PickedStatementFile | null
  plan: StatementImportPlan | null
  reviewPairs: ReviewPair[]
  /** Positions in plan.rows of reviewed pairs the user marked as different transactions. */
  separate: number[]
  report: StatementImportReport | null
  merchants: MerchantReviewItem[]

  pickFile(options?: { anyType?: boolean }): Promise<void>
  submitPassword(password: string): Promise<void>
  chooseTemplate(templateId: string): Promise<void>
  /** From the summary: review the possible duplicates, or import when there are none. */
  continueFromSummary(): Promise<'committed' | 'stale' | 'review' | 'failed'>
  setSeparate(position: number, separate: boolean): void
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

const INITIAL = {
  step: { kind: 'pick', notice: null } as StatementImportStep,
  file: null,
  plan: null,
  reviewPairs: [],
  separate: [],
  report: null,
  merchants: [],
}

/** Let the screen draw the step that was just set before blocking the JS thread. */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export const useStatementImportStore = create<StatementImportState>()((set, get) => {
  async function prepare(options: { templateId?: string } = {}): Promise<void> {
    const { file } = get()
    if (!pending || !file) return
    set({ step: { kind: 'reading' } })
    await nextFrame()

    const result = await prepareStatement({
      bytes: pending.bytes,
      fileName: file.name,
      crypto: quickStatementCrypto,
      templates: await loadStatementTemplates(getDrizzleDb()),
      password: pending.password,
      templateId: options.templateId,
    })

    switch (result.status) {
      case 'ready':
        pending = null
        return plan(result.input)
      case 'file-error':
        if (result.error.code === 'password-required') return set({ step: { kind: 'password', wrongPassword: false } })
        if (result.error.code === 'wrong-password') return set({ step: { kind: 'password', wrongPassword: true } })
        pending = null
        if (result.error.code === 'unsupported-encryption') return set({ step: { kind: 'unsupported-encryption' } })
        return set({ step: { kind: 'pick', notice: 'This file could not be read as a bank statement.' } })
      case 'several-templates':
        return set({
          step: {
            kind: 'choose-template',
            templates: result.matches.map(({ template }) => ({
              id: template.id,
              name: template.name,
              bank: template.bank ?? null,
            })),
          },
        })
      case 'no-template':
        pending = null
        return set({ step: { kind: 'no-template' } })
      case 'unknown-template':
      case 'parse-error':
        pending = null
        return set({ step: { kind: 'error', message: 'The rows of this statement could not be read.' } })
    }
  }

  async function plan(input: StatementImportInput): Promise<void> {
    set({ step: { kind: 'planning' } })
    await nextFrame()
    const db = getDrizzleDb()
    const planned = await planStatementImport(db, input)
    set({
      plan: planned,
      reviewPairs: await getReviewPairs(db, planned),
      separate: [],
      step: { kind: 'summary', changed: false },
    })
  }

  async function guard<T>(action: () => Promise<T>, failed: T): Promise<T> {
    try {
      return await action()
    } catch (error) {
      pending = null
      set({ step: { kind: 'error', message: errorMessage(error) } })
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

    pickFile: (options = {}) =>
      guard(async () => {
        const picked = await pickStatementFile(options)
        if (picked.kind === 'cancelled') return
        if (picked.kind === 'not-a-statement') {
          return set({ step: { kind: 'pick', notice: `${picked.name} is not an Excel or CSV file.` } })
        }

        set({ ...INITIAL, file: picked.file, step: { kind: 'reading' } })
        await nextFrame()
        pending = { bytes: await readStatementFile(picked.file) }
        await prepare()
      }, undefined),

    submitPassword: (password) =>
      guard(async () => {
        if (!pending) return
        pending = { ...pending, password }
        await prepare()
      }, undefined),

    chooseTemplate: (templateId) => guard(() => prepare({ templateId }), undefined),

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

    commit: () =>
      guard(async () => {
        const { plan: planned, separate } = get()
        if (!planned) return 'failed' as const
        set({ step: { kind: 'importing' } })
        await nextFrame()

        const db = getDrizzleDb()
        const result = await commitStatementImport(db, planned, { separate }, { encryptNarration: encryptText })
        if (result.status === 'stale') {
          // An SMS was saved meanwhile: plan again, keeping the answers that still apply
          const replanned = await planStatementImport(db, planned.input)
          const reviewPairs = await getReviewPairs(db, replanned)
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
      set({ ...INITIAL })
    },
  }
})
