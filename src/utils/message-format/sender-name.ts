import { bankFromSender } from '@/utils/sms/bank-from-sender'

const BANK_NAMES: Record<string, string> = {
  HDFC: 'HDFC Bank',
  ICICI: 'ICICI Bank',
  SBI: 'SBI',
  AXIS: 'Axis Bank',
  KOTAK: 'Kotak Bank',
}

/** Who sends a format's messages: "HDFC Bank", or the sender's own header ("PAYTMB" in "VM-PAYTMB-S"). */
export function senderName(sender: string | undefined): string {
  const address = sender?.trim()
  if (!address) return 'Unknown sender'
  const bank = bankFromSender(address)
  return (bank && BANK_NAMES[bank]) || address.split('-')[1] || address
}
