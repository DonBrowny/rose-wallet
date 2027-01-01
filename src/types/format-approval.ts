/**
 * Why Approve refused a message format's tags (#278). Examples are counted from 0. The values are for the screen only:
 * they are never logged.
 */
export type ApprovalProblem =
  /** The template would read another amount from the example than the one tagged. */
  | { kind: 'wrong'; field: 'amount'; example: number; tagged: number; read: number }
  /** The template would read another merchant; `read` is null when it reads none. */
  | { kind: 'wrong'; field: 'merchant'; example: number; tagged: string; read: string | null }
  /** Fewer than half of the examples are read right, and these are not read at all. */
  | { kind: 'unread'; examples: number[] }
