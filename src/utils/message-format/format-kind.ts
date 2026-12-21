import {
  ArrowDownLeft,
  Banknote,
  CreditCard,
  Forward,
  Landmark,
  ReceiptText,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native'
import { senderName } from './sender-name'

interface FormatKind {
  words: RegExp
  title: string
  icon: LucideIcon
}

// In this order: credit words win over the others, and a cash withdrawal names the card.
const KINDS: FormatKind[] = [
  { words: /\b(credited|received|refund(ed)?|deposited|reversed)\b/i, title: 'Money received', icon: ArrowDownLeft },
  { words: /\b(atm|cash|withdrawn|withdrawal)\b/i, title: 'Cash withdrawal', icon: Banknote },
  { words: /\bcard\b/i, title: 'Card spend', icon: CreditCard },
  { words: /\bwallet\b/i, title: 'Wallet payment', icon: Wallet },
  { words: /\b(bill|recharge|payment of)\b/i, title: 'Bill payment', icon: ReceiptText },
  { words: /\b(debited|deducted|charged|sent|paid|spent|transferred)\b/i, title: 'Money sent', icon: Forward },
]

export interface FormatHeading {
  title: string
  icon: LucideIcon
  /** Who sends it. Left out when it is the title. */
  sender?: string
}

/** A format's title and icon: its kind, from the words of its template, or else who sends it. */
export function formatHeading({ template, sender }: { template: string; sender?: string }): FormatHeading {
  const name = senderName(sender)
  const kind = KINDS.find(({ words }) => words.test(template))
  return kind ? { title: kind.title, icon: kind.icon, sender: name } : { title: name, icon: Landmark }
}
