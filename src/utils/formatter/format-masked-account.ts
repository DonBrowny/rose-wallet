/** "•••• 4321" for the last digits of an account; null when there are none. */
export function formatMaskedAccount(account: string | null | undefined): string | null {
  const digits = account?.trim()
  return digits ? `•••• ${digits}` : null
}
