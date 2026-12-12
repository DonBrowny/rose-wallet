import { normalizeReferenceNumber } from './normalize-reference-number'

/**
 * A cue word followed by exactly 12 digits (the UPI / IMPS reference length).
 * Cues: "Ref", "Ref No", "Ref No.", "Refno", "Reference No", "UPI Ref No", "IMPS Ref No.",
 * "UPI:", "UPI", "RRN", "UTR", "UTR No", "Txn ID", "Transaction ID".
 */
const CUED_REFERENCE =
  /\b(?:ref(?:erence)?\.?\s*(?:no|num|number)?\.?|rrn(?:\s*no)?\.?|utr(?:\s*no)?\.?|t(?:xn|ransaction)\s*id|upi)\s*[:#-]?\s*(\d{12})(?!\d)/gi

/**
 * Statement slash format: "UPI/DR/<ref>/<NAME>/...". Also "UPI/CR/", plain "UPI/<ref>/",
 * and SBI refunds "UPI/REF/<ref>/CR".
 */
const SLASH_NARRATION_REFERENCE = /\bUPI\/(?:(?:DR|CR|REF)\/)?(\d{12})(?=\/|\s|$)/gi

/** Statement dash format: "UPI-<NAME>-<handle>-<IFSC>-<ref>-...". The IFSC anchors the ref. */
const DASH_NARRATION_REFERENCE = /\bUPI-[^\n]*?-[A-Z]{4}0[A-Z0-9]{6}-(\d{12})(?![0-9A-Z])/gi

/** Statement IMPS format: "IMPS-<ref>-<NAME>-..." (HDFC), "IMPS/<ref>/..." */
const IMPS_NARRATION_REFERENCE = /\bIMPS[-/](\d{12})(?=[-/\s]|$)/gi

const RULES = [SLASH_NARRATION_REFERENCE, DASH_NARRATION_REFERENCE, IMPS_NARRATION_REFERENCE, CUED_REFERENCE]

/**
 * Read the bank transaction reference (UPI / IMPS) from an SMS body or a statement narration.
 * Returns the normalized reference, or undefined when there is none or the text holds
 * conflicting candidates: a wrong reference is worse than a missing one.
 */
export function extractReferenceNumber(text: string | null | undefined): string | undefined {
  if (!text) return undefined

  const found = new Set<string>()
  for (const rule of RULES) {
    for (const match of text.matchAll(rule)) {
      const reference = normalizeReferenceNumber(match[1])
      if (reference) found.add(reference)
    }
  }

  if (found.size !== 1) return undefined
  return found.values().next().value
}
