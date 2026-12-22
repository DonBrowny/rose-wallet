import type { StatementColumnRole } from '@/utils/statement/types'
import {
  ArrowDownLeft,
  ArrowDownUp,
  ArrowUpRight,
  Calendar,
  CircleMinus,
  Hash,
  TextAlignStart,
  type LucideIcon,
} from 'lucide-react-native'

/** What a statement column holds, or `none`: Not used. */
export type ColumnRoleChoice = StatementColumnRole | 'none'

interface ColumnRoleInfo {
  icon: LucideIcon
  /** On the role button: "Debit · out". */
  short: string
  /** In the role sheet and for TalkBack: "Debit · money out". */
  title: string
  /** In the role sheet, when no other column has the role. */
  description: string
}

/** The roles in the order the role sheet lists them (43). */
export const COLUMN_ROLE_CHOICES: readonly ColumnRoleChoice[] = [
  'date',
  'narration',
  'debit',
  'credit',
  'amount',
  'ref',
  'none',
]

export const COLUMN_ROLES: Record<ColumnRoleChoice, ColumnRoleInfo> = {
  date: { icon: Calendar, short: 'Date', title: 'Date', description: 'The day of each transaction' },
  narration: {
    icon: TextAlignStart,
    short: 'Description',
    title: 'Description',
    description: 'Who or what the money was for',
  },
  debit: { icon: ArrowUpRight, short: 'Debit · out', title: 'Debit · money out', description: 'Money going out' },
  credit: { icon: ArrowDownLeft, short: 'Credit · in', title: 'Credit · money in', description: 'Money coming in' },
  amount: {
    icon: ArrowDownUp,
    short: 'Amount',
    title: 'Amount · in and out',
    description: 'One column for money in and out · replaces Debit and Credit',
  },
  ref: { icon: Hash, short: 'Reference', title: 'Reference', description: 'A transaction or cheque number · optional' },
  none: { icon: CircleMinus, short: 'Not used', title: 'Not used', description: 'Rose ignores this column' },
}
