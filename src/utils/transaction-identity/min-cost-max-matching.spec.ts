import { minCostMaxMatching } from './min-cost-max-matching'

describe('minCostMaxMatching', () => {
  it('returns no pairs without edges', () => {
    expect(minCostMaxMatching(2, 3, [])).toEqual([-1, -1])
  })

  it('takes the cheaper of two pairings of the same size', () => {
    const match = minCostMaxMatching(2, 2, [
      { left: 0, right: 0, cost: 5 },
      { left: 0, right: 1, cost: 1 },
      { left: 1, right: 0, cost: 1 },
      { left: 1, right: 1, cost: 5 },
    ])
    expect(match).toEqual([1, 0])
  })

  it('prefers more pairs over a lower cost', () => {
    // Pairing 0-1 alone costs 0, but leaves both 1 and 0 alone
    const match = minCostMaxMatching(2, 2, [
      { left: 0, right: 0, cost: 3 },
      { left: 0, right: 1, cost: 0 },
      { left: 1, right: 1, cost: 3 },
    ])
    expect(match).toEqual([0, 1])
  })

  it('re-routes earlier pairs to add one (a chain)', () => {
    // Left i links to right i (cost 1) and right i - 1 (cost 0)
    const edges = [0, 1, 2].flatMap((i) => [
      { left: i, right: i, cost: 1 },
      ...(i > 0 ? [{ left: i, right: i - 1, cost: 0 }] : []),
    ])
    expect(minCostMaxMatching(3, 3, edges)).toEqual([0, 1, 2])
  })

  it('leaves extra items alone', () => {
    expect(minCostMaxMatching(3, 1, [{ left: 1, right: 0, cost: 2 }])).toEqual([-1, 0, -1])
  })

  it('rejects an edge out of range or with a negative cost', () => {
    expect(() => minCostMaxMatching(1, 1, [{ left: 0, right: 1, cost: 0 }])).toThrow('out of range')
    expect(() => minCostMaxMatching(1, 1, [{ left: 0, right: 0, cost: -1 }])).toThrow('negative cost')
  })

  it('handles a year-long daily run quickly', () => {
    const days = 366
    const edges = Array.from({ length: days }, (_, i) => [i - 1, i, i + 1])
      .flatMap((rights, left) => rights.map((right) => ({ left, right, cost: Math.abs(right - left) })))
      .filter((edge) => edge.right >= 0 && edge.right < days)
    const started = Date.now()
    const match = minCostMaxMatching(days, days, edges)
    expect(match.every((right, left) => right === left)).toBe(true)
    expect(Date.now() - started).toBeLessThan(2000)
  })
})
