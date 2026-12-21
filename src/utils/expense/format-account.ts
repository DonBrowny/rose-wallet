/** "HDFC · XX4412", "HDFC" or "XX4412": what is known of the account; null when nothing is. */
export function formatAccount(bank: string | null | undefined, account: string | null | undefined): string | null {
  const parts = [bank?.trim(), account?.trim() ? `XX${account.trim()}` : undefined].filter(Boolean)
  return parts.length > 0 ? parts.join(' · ') : null
}
