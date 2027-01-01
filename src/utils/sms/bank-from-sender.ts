const SENDER_BANKS: [RegExp, string][] = [
  [/HDFC/i, 'HDFC'],
  [/ICICI/i, 'ICICI'],
  [/SBI/i, 'SBI'],
  [/AXIS/i, 'AXIS'],
  [/KOTAK/i, 'KOTAK'],
]

/**
 * The bank a sender id belongs to, read from the header after the first hyphen ("VM-HDFCBK-S"
 * and "JD-ICICIBANK" are HDFC and ICICI). The names match the default statement templates' `bank`.
 */
export function bankFromSender(address: string): string | undefined {
  const header = address.trim().split('-')[1] ?? ''
  return SENDER_BANKS.find(([pattern]) => pattern.test(header))?.[1]
}
