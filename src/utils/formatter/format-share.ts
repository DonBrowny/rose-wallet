/** An amount's share of a total: "1.2%", "<0.1%". Null when there is no total to share. */
export function formatShare(amount: number, total: number): string | null {
  if (total <= 0) return null
  const percent = (amount / total) * 100
  if (percent > 0 && percent < 0.05) return '<0.1%'
  return `${Number(percent.toFixed(1))}%`
}
