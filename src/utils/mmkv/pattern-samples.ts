import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { ReviewTxn } from '@/types/sms-parsing'
import { encryptText, tryDecryptText } from '@/utils/crypto/secure-text'
import { storage } from './storage'

type SampleMap = Record<string, ReviewTxn[]>

const KEY = MMKV_KEYS.PATTERNS.DISCOVERY_SAMPLES_V2

function isPlain(stored: string): boolean {
  return stored.startsWith('{')
}

function readSamples(): SampleMap {
  const stored = storage.getString(KEY)
  if (!stored) return {}
  const json = isPlain(stored) ? stored : tryDecryptText(stored)
  try {
    return json ? (JSON.parse(json) as SampleMap) : {}
  } catch {
    return {}
  }
}

/** Samples are messages, so they are stored encrypted, as the messages in the database are. */
function writeSamples(samples: SampleMap): void {
  storage.set(KEY, encryptText(JSON.stringify(samples)))
}

export function getPatternSamplesByName(name: string): ReviewTxn[] {
  return readSamples()[name] ?? []
}

export function setPatternSamplesByName(name: string, samples: ReviewTxn[]): void {
  writeSamples({ ...readSamples(), [name]: samples })
}

export function deletePatternSamplesByName(name: string): void {
  const samples = readSamples()
  if (!(name in samples)) return
  delete samples[name]
  writeSamples(samples)
}

/** Samples written before they were encrypted: plain JSON. */
export function hasPlainPatternSamples(): boolean {
  return isPlain(storage.getString(KEY) ?? '')
}

export function encryptPlainPatternSamples(): void {
  if (hasPlainPatternSamples()) writeSamples(readSamples())
}
