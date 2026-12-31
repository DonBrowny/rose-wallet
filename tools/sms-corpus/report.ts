import type { Count, CountKey } from './count-reading'

/** A count on the wrong side of its limit, with the messages that put it there. */
export interface Miss {
  key: CountKey
  text: string
}

/** The counts that are worse than their limits, and those that are better: a better count raises its limit. */
export function compareWithLimits(counts: readonly Count[], limits: Readonly<Record<CountKey, number>>) {
  const worse: Miss[] = []
  const better: Miss[] = []
  for (const count of counts) {
    const limit = limits[count.key]
    const isWorse = count.side === 'at least' ? count.count < limit : count.count > limit
    const isBetter = count.side === 'at least' ? count.count > limit : count.count < limit
    if (isWorse) {
      worse.push({
        key: count.key,
        text: `${count.key} (${count.label}): ${count.count} of ${count.of}, limit ${count.side} ${limit}. ${
          count.side === 'at least' ? 'Not counted' : 'Counted'
        }: ${count.wrongSide.join(', ')}`,
      })
    }
    if (isBetter) {
      better.push({
        key: count.key,
        text: `${count.key} (${count.label}): ${count.count} of ${count.of} is better than its limit ${limit}: set LIMITS.${count.key} to ${count.count}`,
      })
    }
  }
  return { worse, better }
}

/** One table: each count, its total and limit, and the count for each bank. */
export function countTable(title: string, counts: readonly Count[], limits?: Readonly<Record<CountKey, number>>) {
  const rows = counts.map((count) => {
    const banks = Object.entries(count.byBank)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bank, each]) => `${bank} ${each.count}/${each.of}`)
      .join(' · ')
    const limit = limits ? `${count.side} ${limits[count.key]}` : count.side === 'at least' ? 'higher' : 'lower'
    return `| ${count.label} | ${count.count} of ${count.of} | ${limit} |${banks ? ` ${banks} |` : ''}`
  })
  const third = limits ? 'Limit' : 'Better when'
  const head = counts.some((count) => Object.keys(count.byBank).length)
    ? `| What is counted | Count | ${third} | By bank |\n|---|---|---|---|`
    : `| What is counted | Count | ${third} |\n|---|---|---|`
  return [title, '', head, ...rows].join('\n')
}
