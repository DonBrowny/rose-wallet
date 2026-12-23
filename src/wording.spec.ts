import { readdirSync, readFileSync } from 'fs'
import path from 'path'
import ts from 'typescript'

// The words of the app, from design-handoff/WORDING_CHANGES.md: which ones never show, and which ones say what the app
// does with the user's data. It reads the source, so labels only TalkBack reads are covered too.

const FOLDERS = ['app', 'screens', 'ui', 'hooks', 'theme', 'utils', 'services']

/** Messages for the log, never shown: the code calls message formats patterns. */
const LOGGED = [/^services\/migrations\//, /^services\/sms-parsing\/pattern-approval-service\.ts$/]

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(file)
    return /\.tsx?$/.test(entry.name) && !/\.(spec|stories)\.tsx?$/.test(entry.name) ? [file] : []
  })
}

/** What JSX and strings say in a file, with `…` for a value. Not what they are used for: a style name comes too. */
function textsIn(source: string, fileName = 'file.tsx'): string[] {
  const texts: string[] = []
  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isLiteralTypeNode(node)) return
    if (ts.isJsxText(node) || ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      texts.push(node.text)
    } else if (ts.isTemplateExpression(node)) {
      texts.push([node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join('…'))
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true))
  return texts.map((text) => text.replace(/\s+/g, ' ').trim()).filter(Boolean)
}

const texts = FOLDERS.flatMap((folder) => sourceFiles(path.join(__dirname, folder))).flatMap((file) => {
  const name = path.relative(__dirname, file).split(path.sep).join('/')
  return textsIn(readFileSync(file, 'utf8'), name).map((text) => ({ name, text }))
})

// A text a person reads has a space, or starts with a capital. `/(shared)/patterns` and test IDs do not.
const isRead = (text: string) => !text.startsWith('/') && /\s|^[A-Z]/.test(text)

const NEVER = /\brosie\b|\bpatterns?\b|\bpdf\b|\bmessage cop(y|ies)\b/i

describe('the wording of the app', () => {
  it('says Rose, message formats, and Excel or CSV', () => {
    const wrong = texts.filter(
      ({ name, text }) => isRead(text) && NEVER.test(text) && !LOGGED.some((file) => file.test(name))
    )

    expect(wrong).toEqual([])
  })

  it.each([
    'Choose an Excel or CSV file',
    'Before importing',
    'Add expenses from an Excel or CSV statement',
    'Excel or CSV, read on this phone',
    'Messages are read on this phone. Their text is stored encrypted and never leaves it.',
    'Everything is stored on this phone. Export it as a CSV file or delete it at any moment.',
    'Stored only on this phone — yours to export or wipe',
    'no network permission',
    'No internet permission requested',
    'Nothing left to review.',
    'Kept encrypted on this phone',
    'Six months of history, held on this phone.',
    'Export as CSV',
    'Message text stays encrypted on this phone.',
    'no internet permission. Message text is stored encrypted, and nothing you see here can leave the phone.',
    'Teach Rose to read one',
    'This deletes all your data on this phone: transactions, message formats, categories and settings. It can’t be undone.',
    'Review … message formats',
    'Delete this expense of ₹……? It comes off your totals straight away.',
    'Light',
    'Dark',
    'Extra dark',
  ])('has “%s”', (wanted) => {
    expect(texts.some(({ text }) => text.includes(wanted))).toBe(true)
  })

  it.each([
    ['<Text>Teach Rosie how to read it</Text>', true],
    ["const label = 'Review 2 patterns'", true],
    ['const label = `Review ${count} patterns`', true],
    ["<Text>{'PDF or CSV'}</Text>", true],
    ["router.push('/(shared)/patterns')", false],
    ["import { matchPattern } from '@/utils/pattern/match-pattern'", false],
    ['<Text>Review 2 message formats</Text>', false],
  ])('reads %s', (source, isWrong) => {
    expect(textsIn(source).some((text) => isRead(text) && NEVER.test(text))).toBe(isWrong)
  })
})
