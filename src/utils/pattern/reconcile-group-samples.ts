import { buildTemplateFromLabels } from './build-template-from-labels'
import { extractWithTemplate } from './extract-with-template'
import { findMerchantPlace } from './merchant-place'
import { MERCHANT_PLACEHOLDER } from './placeholders'
import { proposeSlots } from './propose-slots'

interface GroupSample {
  body: string
  amount: number
  merchantRaw: string
}

export interface ReconciledGroup<T> {
  /** Draft extraction template for the group — the consensus winner when one exists. */
  template: string
  samples: T[]
}

/** Consensus building is quadratic in samples examined; groups can be large. */
const MAX_LABEL_SAMPLES = 10

/**
 * Cross-check a group's per-message bootstrap guesses against each other.
 * Each sample proposes a template from its own guesses; the template that
 * reproduces the most samples wins, and every sample it can read is re-filled
 * from it. A minority mis-extraction (balance picked over amount, missed
 * merchant) is thereby outvoted by the group instead of surfacing in review.
 * Samples the winner cannot read keep their bootstrap values.
 */
export function reconcileGroupSamples<T extends GroupSample>(samples: T[]): ReconciledGroup<T> {
  if (samples.length === 0) return { template: '', samples }

  const built = buildTemplateFromLabels(
    samples.slice(0, MAX_LABEL_SAMPLES).map((s) => ({
      body: s.body,
      amount: s.amount,
      merchant: s.merchantRaw || undefined,
    }))
  )

  const drafted =
    !built || built.accuracy === 0
      ? { template: proposeFromFirst(samples), samples }
      : { template: built.template, samples: readWith(built.template, samples) }
  return withMerchantPlace(drafted)
}

function proposeFromFirst(samples: readonly GroupSample[]): string {
  const first = samples[0]
  return proposeSlots(first.body, first.amount, first.merchantRaw || undefined).template
}

/** Every sample the template reads, filled from it; the others keep what they had. */
function readWith<T extends GroupSample>(template: string, samples: T[]): T[] {
  return samples.map((sample) => {
    const extraction = extractWithTemplate(template, sample.body)
    if (!extraction?.amount) return sample
    return {
      ...sample,
      amount: extraction.amount,
      merchantRaw: extraction.merchantRaw ?? sample.merchantRaw,
    }
  })
}

/**
 * A draft without a place for the merchant gets one where its messages differ (findMerchantPlace(), #277), when the
 * new template reads every message that the draft reads, with the same amount.
 */
function withMerchantPlace<T extends GroupSample>(drafted: ReconciledGroup<T>): ReconciledGroup<T> {
  if (drafted.template.includes(MERCHANT_PLACEHOLDER)) return drafted
  const template = findMerchantPlace(drafted.samples)
  if (!template || !readsAsWell(template, drafted.template, drafted.samples)) return drafted
  return { template, samples: readWith(template, drafted.samples) }
}

function readsAsWell(template: string, than: string, samples: readonly GroupSample[]): boolean {
  return samples.every(({ body }) => {
    const before = extractWithTemplate(than, body)?.amount
    return before === undefined || extractWithTemplate(template, body)?.amount === before
  })
}
