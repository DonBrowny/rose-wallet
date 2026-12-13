// Reads the XML written by the "SMS Backup & Restore" Android app (ticket #58). Node only and
// development only: never import this from app code.

export interface BackedUpSms {
  address: string
  body: string
  /** Received time, epoch milliseconds. */
  date: number
  /** Android message box: 1 = inbox, 2 = sent, … */
  box: number
}

export const INBOX = 1

// XML allows either quote; the backup uses single quotes for values that hold a double quote
const ATTRIBUTE = /([\w:-]+)=(?:"([^"]*)"|'([^']*)')/g
const ENTITY = /&(?:#(\d+)|#x([0-9a-f]+)|(amp|lt|gt|quot|apos));/gi
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

/** Every `<sms>` element of the backup, in file order. MMS elements are skipped. */
export function readSmsBackup(xml: string): BackedUpSms[] {
  const messages: BackedUpSms[] = []
  for (const element of smsElements(xml)) {
    const attributes = new Map<string, string>()
    for (const [, name, double, single] of element.matchAll(ATTRIBUTE)) {
      attributes.set(name, decodeEntities(double ?? single))
    }

    const date = Number(attributes.get('date'))
    if (!Number.isFinite(date)) continue
    messages.push({
      address: attributes.get('address') ?? '',
      body: attributes.get('body') ?? '',
      date,
      box: Number(attributes.get('type')),
    })
  }
  return messages
}

/**
 * The attribute text of each `<sms …>` start tag. A scan rather than one regex: quoted
 * values may hold a raw ">", which XML allows in attributes, and the file can be tens of MB.
 */
function* smsElements(xml: string): Generator<string> {
  for (let start = xml.indexOf('<sms'); start !== -1; start = xml.indexOf('<sms', start + 1)) {
    if (!/\s/.test(xml[start + 4] ?? '')) continue
    let at = start + 4
    let quote = ''
    while (at < xml.length && (quote || xml[at] !== '>')) {
      if (quote ? xml[at] === quote : xml[at] === '"' || xml[at] === "'") quote = quote ? '' : xml[at]
      at += 1
    }
    yield xml.slice(start + 4, at)
    start = at
  }
}

/**
 * Decodes XML character references. The backup writes characters outside the BMP (emoji) as
 * two references, one per UTF-16 half, so code units are decoded one at a time.
 */
export function decodeEntities(text: string): string {
  return text.replace(ENTITY, (whole, decimal: string, hex: string, named: string) => {
    if (named) return NAMED[named.toLowerCase()]
    const code = decimal ? Number(decimal) : parseInt(hex, 16)
    if (!Number.isFinite(code) || code > 0x10ffff) return whole
    return code <= 0xffff ? String.fromCharCode(code) : String.fromCodePoint(code)
  })
}
