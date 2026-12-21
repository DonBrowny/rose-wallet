const RX_ACCOUNT =
  /\b(?:a\/?c|acct|account|card)\b(?:\s*(?:no\b\.?|number|ending(?:\s+(?:with|in))?))?[\s:.-]*[x*]*(\d{3,})\b/i

/** The account or card a message names, by its last digits: "XX4412". Undefined when it names none. */
export function readAccount(message: string): string | undefined {
  const digits = RX_ACCOUNT.exec(message)?.[1]
  return digits && `XX${digits.slice(-4)}`
}
