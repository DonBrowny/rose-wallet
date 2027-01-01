import { extractWithTemplate } from './extract-with-template'
import { AMT_PLACEHOLDER, isPlaceholderToken } from './placeholders'
import { proposeSlots } from './propose-slots'
import { isSameName } from './same-name'

export interface LabeledSample {
  body: string
  amount: number
  merchant?: string
}

/** What a template makes of one tagged example. */
export type ExampleReading =
  | { kind: 'right' }
  /** It doesn't read the example, or reads no amount or no tagged merchant from it: a format can hold two wordings. */
  | { kind: 'unread' }
  | { kind: 'wrong'; field: 'amount'; tagged: number; read: number }
  | { kind: 'wrong'; field: 'merchant'; tagged: string; read: string }

export interface BuiltTemplate {
  template: string
  warnings: string[]
  /** Fraction of samples the template reproduces exactly (numeric amount compare). */
  accuracy: number
  /** What the template makes of each sample, in their order. */
  readings: ExampleReading[]
}

function templateWarnings(template: string): string[] {
  const warnings: string[] = []
  if (!template.includes(AMT_PLACEHOLDER)) {
    warnings.push('template has no <AMT> placeholder; extraction will not produce an amount')
  }

  const tokens = template.trim().split(/\s+/)
  for (let i = 0; i + 1 < tokens.length; i += 1) {
    if (isPlaceholderToken(tokens[i]) && isPlaceholderToken(tokens[i + 1])) {
      warnings.push(`ambiguous template: ${tokens[i]} and ${tokens[i + 1]} have no anchoring text between them`)
    }
  }

  return warnings
}

/** What a template makes of each tagged example: right, wrong (which value, what was tagged and read), or unread. */
export function readExamples(template: string, samples: readonly LabeledSample[]): ExampleReading[] {
  return samples.map((sample): ExampleReading => {
    const extraction = extractWithTemplate(template, sample.body)
    if (extraction?.amount === undefined) return { kind: 'unread' }
    if (extraction.amount !== sample.amount) {
      return { kind: 'wrong', field: 'amount', tagged: sample.amount, read: extraction.amount }
    }
    if (sample.merchant && extraction.merchantRaw === undefined) return { kind: 'unread' }
    if (sample.merchant && !isSameName(extraction.merchantRaw ?? '', sample.merchant)) {
      return { kind: 'wrong', field: 'merchant', tagged: sample.merchant, read: extraction.merchantRaw ?? '' }
    }
    return { kind: 'right' }
  })
}

/** Each sample proposes a template from its own tags: every one, in the order of the samples, with its readings. */
export function candidateTemplates(samples: readonly LabeledSample[]): BuiltTemplate[] {
  const templates = new Set(samples.map((sample) => proposeSlots(sample.body, sample.amount, sample.merchant).template))
  return [...templates].map((template) => {
    const readings = readExamples(template, samples)
    const accuracy = readings.filter(({ kind }) => kind === 'right').length / samples.length
    return { template, warnings: templateWarnings(template), accuracy, readings }
  })
}

/** The candidate that reads the most right; among equals, the earliest sample's. */
export function mostRight(candidates: readonly BuiltTemplate[]): BuiltTemplate | null {
  return candidates.reduce<BuiltTemplate | null>(
    (best, each) => (!best || each.accuracy > best.accuracy ? each : best),
    null
  )
}

/**
 * Build the final extraction template from user-reviewed samples: propose a
 * candidate template per sample, then keep the one that reproduces the most
 * samples when re-run against them.
 */
export function buildTemplateFromLabels(samples: LabeledSample[]): BuiltTemplate | null {
  if (samples.length === 0) return null
  return mostRight(candidateTemplates(samples))
}
