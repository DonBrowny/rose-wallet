/** Which image of a share a sheet is about (#285). One image shared alone is 1 of 1. */
export interface SharePlace {
  /** From 1, in the order the other app gave them. */
  position: number
  /** How many of the share Rose reads: ten at most. */
  count: number
  /** How many the other app gave: more than `count` when Rose left some out. */
  shared: number
}
