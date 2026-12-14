export interface MatchingEdge {
  left: number
  right: number
  /** Non-negative. */
  cost: number
}

/**
 * The one-to-one pairing of left and right items, over the given edges, with the most pairs,
 * and among those the smallest total cost. Returns, for each left item, the index of its right
 * item, or -1 when it stays unpaired.
 *
 * Successive shortest augmenting paths, found with a Bellman-Ford queue: meant for the small
 * groups the reconciler builds (rows of one amount and type that are a few days apart).
 */
export function minCostMaxMatching(leftCount: number, rightCount: number, edges: readonly MatchingEdge[]): number[] {
  const source = leftCount + rightCount
  const sink = source + 1
  const nodeCount = sink + 1

  // Residual graph: edge e and its reverse e ^ 1, all capacities 1
  const to: number[] = []
  const capacity: number[] = []
  const cost: number[] = []
  const next: number[] = []
  const head = new Array<number>(nodeCount).fill(-1)
  const push = (from: number, target: number, edgeCost: number, edgeCapacity: number) => {
    to.push(target)
    capacity.push(edgeCapacity)
    cost.push(edgeCost)
    next.push(head[from])
    head[from] = to.length - 1
  }
  const addEdge = (from: number, target: number, edgeCost: number) => {
    push(from, target, edgeCost, 1)
    push(target, from, -edgeCost, 0)
  }

  for (let left = 0; left < leftCount; left += 1) addEdge(source, left, 0)
  for (let right = 0; right < rightCount; right += 1) addEdge(leftCount + right, sink, 0)
  const firstPairEdge = to.length
  for (const edge of edges) {
    if (edge.left < 0 || edge.left >= leftCount || edge.right < 0 || edge.right >= rightCount) {
      throw new Error(`minCostMaxMatching: edge ${edge.left}-${edge.right} is out of range`)
    }
    if (!(edge.cost >= 0)) throw new Error(`minCostMaxMatching: edge ${edge.left}-${edge.right} has a negative cost`)
    addEdge(edge.left, leftCount + edge.right, edge.cost)
  }

  const distance = new Array<number>(nodeCount)
  const viaEdge = new Array<number>(nodeCount)
  const queued = new Array<boolean>(nodeCount)
  for (;;) {
    distance.fill(Number.POSITIVE_INFINITY)
    viaEdge.fill(-1)
    queued.fill(false)
    distance[source] = 0
    const queue = [source]
    queued[source] = true
    for (let at = 0; at < queue.length; at += 1) {
      const node = queue[at]
      queued[node] = false
      for (let e = head[node]; e !== -1; e = next[e]) {
        if (capacity[e] === 0) continue
        const through = distance[node] + cost[e]
        if (through >= distance[to[e]]) continue
        distance[to[e]] = through
        viaEdge[to[e]] = e
        if (!queued[to[e]]) {
          queued[to[e]] = true
          queue.push(to[e])
        }
      }
    }
    if (distance[sink] === Number.POSITIVE_INFINITY) break

    for (let node = sink; node !== source; node = to[viaEdge[node] ^ 1]) {
      capacity[viaEdge[node]] -= 1
      capacity[viaEdge[node] ^ 1] += 1
    }
  }

  const match = new Array<number>(leftCount).fill(-1)
  for (let e = firstPairEdge; e < to.length; e += 2) {
    if (capacity[e] === 0) match[to[e ^ 1]] = to[e] - leftCount
  }
  return match
}
