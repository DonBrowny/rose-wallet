import { readdirSync, readFileSync } from 'fs'
import path from 'path'
import ts from 'typescript'

// The words of the app, from design-handoff/WORDING_CHANGES.md: which ones never show, and which ones say what the app
// does with the user's data. It reads the source, so labels only TalkBack reads are covered too.

const FOLDERS = ['app', 'screens', 'ui', 'hooks', 'theme', 'utils', 'services']

/**
 * Where "pattern" may stay: it is what the code calls a message format. These are messages for the log and a
 * migration's id. The id can show: when a migration fails, the app cannot start, and the small line with the technical
 * reason names it ("App migration error: pattern-samples-encryption: …", migration-runner.ts). That line is for a bug
 * report.
 */
const INTERNAL = [/^services\/migrations\//, /^services\/sms-parsing\/pattern-approval-service\.ts$/]

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(file)
    return /\.tsx?$/.test(entry.name) && !/\.(spec|stories)\.tsx?$/.test(entry.name) ? [file] : []
  })
}

interface FoundText {
  text: string
  /** Written between tags, so it shows whatever it looks like. Any other string may be a style name or a test ID. */
  inJsx: boolean
}

/** Between tags, also as `{'text'}` or `{one ? 'text' : 'texts'}`. */
function isInJsx(node: ts.Node): boolean {
  const { parent } = node
  if (ts.isJsxText(node)) return true
  if (ts.isConditionalExpression(parent)) return parent.condition !== node && isInJsx(parent)
  if (ts.isBinaryExpression(parent)) {
    return /^(&&|\|\||\?\?)$/.test(parent.operatorToken.getText()) && isInJsx(parent)
  }
  if (ts.isParenthesizedExpression(parent) || ts.isTemplateSpan(parent) || ts.isTemplateExpression(parent)) {
    return isInJsx(parent)
  }
  return ts.isJsxExpression(parent) && (ts.isJsxElement(parent.parent) || ts.isJsxFragment(parent.parent))
}

/** What JSX and strings say in a file, with `…` for a value. */
function textsIn(source: string, fileName = 'file.tsx'): FoundText[] {
  const texts: FoundText[] = []
  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isLiteralTypeNode(node)) return
    if (ts.isJsxText(node) || ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      texts.push({ text: node.text, inJsx: isInJsx(node) })
    } else if (ts.isTemplateExpression(node)) {
      const text = [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join('…')
      texts.push({ text, inJsx: isInJsx(node) })
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true))
  return texts.map((found) => ({ ...found, text: found.text.replace(/\s+/g, ' ').trim() })).filter(({ text }) => text)
}

const texts = FOLDERS.flatMap((folder) => sourceFiles(path.join(__dirname, folder))).flatMap((file) => {
  const name = path.relative(__dirname, file).split(path.sep).join('/')
  return textsIn(readFileSync(file, 'utf8'), name).map((found) => ({ name, ...found }))
})

// Text between tags is always read. Any other string is when it has a space or starts with a capital:
// `/(shared)/patterns` and test IDs do not.
const isRead = ({ text, inJsx }: FoundText) => inJsx || (!text.startsWith('/') && /\s|^[A-Z]/.test(text))

/** The files of receipts, which can be PDFs. A bank statement never is one (WORDING_CHANGES.md), so no other file says it. */
const RECEIPT_FILE = /(^|\/)receipts?(-[a-z-]+)?[/.]/
const PDF = /\bpdfs?\b/gi

const NEVER = /\brosie\b|\bpatterns?\b|\bpdfs?\b|\bmessage cop(y|ies)\b|^scan messages$/i

function isWrong(found: FoundText & { name: string }): boolean {
  const text = RECEIPT_FILE.test(found.name) ? found.text.replace(PDF, '') : found.text
  return isRead(found) && NEVER.test(text)
}

describe('the wording of the app', () => {
  it('says Rose, message formats, Excel or CSV, and Scan SMS on its button', () => {
    const wrong = texts.filter((found) => isWrong(found) && !INTERNAL.some((file) => file.test(found.name)))

    expect(wrong).toEqual([])
  })

  it.each([
    'Choose an Excel or CSV file',
    'Before importing',
    'Add expenses from an Excel or CSV statement',
    'Excel or CSV, read on this phone',
    'Messages and payment screenshots are read on this phone. They and your receipts are stored encrypted.',
    'Everything is stored on this phone. Export it as a CSV file or delete it at any moment.',
    'Stored only on this phone — yours to export or wipe',
    'no network permission',
    'No internet permission requested',
    'Nothing left to review.',
    'Kept encrypted on this phone',
    'Six months of history, held on this phone.',
    'Export as CSV',
    'Message text stays encrypted on this phone.',
    'no internet permission. Message text, payment screenshots and receipts are stored encrypted, and Rose sends nothing off the phone unless you share it.',
    'Teach Rose to read one',
    'This deletes all your data on this phone: transactions with their screenshots and receipts, message formats, categories and settings. It can’t be undone.',
    'Review … message formats',
    'Delete this expense of ₹……? It comes off your totals straight away….',
    'Paid by UPI?',
    'Tap Share on the payment in your UPI app, then pick Rose Wallet.',
    'Reads payment screenshots you share',
    'On this phone. Nothing is sent anywhere.',
    'The payment screenshots you share are read on this phone. They and your receipts are left out of Android’s backup, and deleted with their expense.',
    'Message text, statement descriptions and payment screenshots are stored encrypted and never leave it. Receipts are stored encrypted too, and leave it only when you share one.',
    'Keeps receipts with their expenses',
    'Kept encrypted on this phone. It goes when you delete the expense, and a CSV export leaves it out.',
    'Scan SMS',
    ', and its receipt is deleted with it',
    ', and its … receipts are deleted with it',
    'Add a receipt',
    'Up to … MB each',
    'Take a photo',
    'Choose files',
    'Stays on this phone.',
    'Rose sees only what you pick, and keeps it encrypted with the expense.',
    'Kept encrypted on this phone. Five is the most.',
    'Kept encrypted on this phone only. Share it to keep a copy.',
    'Remove this receipt?',
    'The ₹… expense stays. The receipt is deleted from Rose and can’t be brought back.',
    'Rose can’t show this receipt right now.',
    'Receipt taken off',
    'None yet · add one from an expense',
    'Receipts are kept encrypted on this phone only. Android’s backup leaves them out, so a new phone won’t have them.',
    'Open an expense and tap Add a receipt to keep it for a warranty, a return or a claim.',
    'Rose keeps images and PDFs. That file is neither.',
    'Rose reads your bank messages on this phone, only when you ask.',
    'Light',
    'Dark',
    'Extra dark',
    'Last scan was …',
    'Spends in your bank messages since then aren’t counted yet.',
    'Notifications are off for Rose',
    'Allow them in Android settings to get reminders.',
    'Open Android settings',
    'Scan reminders',
    'A notification when a scan is due',
    'After 3 days without a scan, around …',
    'Every day, around …',
    'Android is blocking Rose’s notifications',
    'Waiting for SMS access',
    'Remind me to scan',
    'A notification, around the time you choose',
    'One reminder, then Rose waits for your next scan',
    'Not on a day you have scanned. Stops after two weeks if you don’t open Rose.',
    'Time of day',
    'A reminder never shows an amount or a shop. Rose reads your bank messages only when you ask: a tap on the reminder starts the scan. After the phone restarts, reminders wait until you open Rose.',
    'Rose isn’t reading your bank SMS, so no reminder is sent.',
    'Notifications weren’t allowed, so reminders stay off.',
    'Your scan before this one was …. Rose can remind you sooner.',
    'Turn on reminders',
    'Reminds you to scan, when you turn it on',
  ])('has “%s”', (wanted) => {
    expect(texts.some(({ text }) => text.includes(wanted))).toBe(true)
  })

  // What is said of the other ways in has to name the shared screenshots too, in the app and where it is presented.
  const readme = readFileSync(path.join(__dirname, '../README.md'), 'utf8').split('\n')
  const said = [...texts.filter(isRead).map(({ text }) => text), ...readme]

  const STORED = /\bstored encrypted\b/

  it.each([
    ['where expenses come from', /\bstatements\b.*\b(?:typed|you type)\b/],
    ['what is stored encrypted', STORED],
  ])('names the payment screenshots wherever it says %s', (_, topic) => {
    const found = said.filter((text) => topic.test(text))

    expect(found.length).toBeGreaterThan(2)
    expect(found.filter((text) => !/payment screenshots/.test(text))).toEqual([])
  })

  it('names the receipts wherever it says what is stored encrypted, or left out of the backup', () => {
    const found = said.filter((text) => STORED.test(text) || /\bbackup\b.*\bout\b|\bout of\b.*\bbackup\b/.test(text))

    expect(found.length).toBeGreaterThan(4)
    expect(found.filter((text) => !/\breceipts\b/i.test(text))).toEqual([])
  })

  // It keeps them and shows them. A receipt of a payment app, shared as an image, is a payment screenshot.
  it('never says that Rose reads a receipt', () => {
    const sentences = said.flatMap((text) => text.split(/(?<=[.:!?])\s/))

    const reads = (text: string) => /\b(reads?|reading)\b/i.test(text.replace(/could(n’t| not) (be )?read/gi, ''))
    expect(sentences.filter((text) => /\breceipts?\b/i.test(text) && reads(text))).toEqual([])
  })

  it.each([
    ['ui/organisms/receipt-view/receipt-view.tsx', 'PDF · page 1', false],
    ['ui/organisms/receipts-view/receipts-view.tsx', 'Images and PDFs', false],
    ['utils/receipt/receipt-words.ts', 'Rose keeps images and PDFs.', false],
    // The rest of the rule holds there too, and the word is forbidden everywhere else.
    ['utils/receipt/receipt-words.ts', 'A PDF of 2 patterns', true],
    ['ui/organisms/import-statement-view/import-statement-view.tsx', 'Choose a PDF or CSV file', true],
    ['ui/organisms/expense-detail-view/expense-detail-view.tsx', 'Images and PDFs', true],
    ['utils/screenshot/read-receipts.ts', 'Images and PDFs', true],
  ])('in %s, for “%s”: wrong is %s', (name, text, wrong) => {
    expect(isWrong({ name, text, inJsx: false })).toBe(wrong)
  })

  // Since #295 a store build declares SMS and notifications (app.config.spec.ts). "No internet permission" stays true.
  const ONE_PERMISSION =
    /\b(only|one|single|just) (android )?permission\b|\bonly (asks|asked|needs|wants) (for )?(sms|read_sms|your messages)\b|\bonly read_sms\b/i

  it('never says that Rose has only one permission', () => {
    expect(said.filter((text) => ONE_PERMISSION.test(text))).toEqual([])
  })

  it.each([
    ['Rose asks for one permission: SMS.', true],
    ['The only permission Rose has is SMS', true],
    ['Rose only asks for SMS access', true],
    ['Store builds declare only READ_SMS', true],
    ['Rose has no internet permission.', false],
    ['No internet permission requested', false],
    ['Rose reads your bank messages on this phone, only when you ask.', false],
  ])('finds one permission in “%s”: %s', (text, found) => {
    expect(ONE_PERMISSION.test(text)).toBe(found)
  })

  it('says nothing of an upload: a receipt stays on the phone', () => {
    expect(texts.filter((found) => isRead(found) && /\bupload/i.test(found.text))).toEqual([])
  })

  it.each([
    ['<Text>Teach Rosie how to read it</Text>', true],
    ["const label = 'Review 2 patterns'", true],
    ['const label = `Review ${count} patterns`', true],
    ["<Text>{'PDF or CSV'}</Text>", true],
    ['<Text>patterns</Text>', true],
    ["<Text>{'patterns'}</Text>", true],
    ["<Text>{count} {count === 1 ? 'pattern' : 'patterns'}</Text>", true],
    ["<Text>{kind === 'pattern' ? 'format' : 'message'}</Text>", false],
    ["<View testID='patterns' />", false],
    ["router.push('/(shared)/patterns')", false],
    ["import { matchPattern } from '@/utils/pattern/match-pattern'", false],
    ['<Text>Review 2 message formats</Text>', false],
    ["<SheetOption title='Scan messages' />", true],
    ['<Text>Scan your messages</Text>', false],
  ])('reads %s', (source, isWrong) => {
    expect(textsIn(source).some((found) => isRead(found) && NEVER.test(found.text))).toBe(isWrong)
  })
})
