// What imports what, for `--changed`: which code a story or a screen is made of. Pure: files come in as paths and text.
import { toId, storyNameFromExport } from 'storybook/internal/csf'
import ts from 'typescript'

/** The start of a testID as the code writes it: 'home-add' whole, or `home-expense-` of `home-expense-${index}`. */
export interface IdStart {
  text: string
  /** Something else comes after the text, made at run time. */
  isOpen: boolean
}

export interface SourceFile {
  /** What the file loads when it runs, as written. Types are left out: they are gone from the app. */
  imports: string[]
  /** Every text in the code that can be a testID or the start of one. */
  ids: IdStart[]
  /**
   * Every text in the code, for finding who draws a label, as its fixed parts: `${left} of 4 selected` is
   * ['', ' of 4 selected'], and a text with nothing made at run time has one part.
   */
  texts: string[][]
  /** The IDs of the stories the file holds. */
  stories: string[]
}

const CODE = /\.(ts|tsx|js|jsx)$/
const ID = /^[a-zA-Z][\w:]*(-[\w:]*)*$/

const isTypesOnly = (clause: ts.ImportClause) =>
  clause.phaseModifier === ts.SyntaxKind.TypeKeyword ||
  (!clause.name &&
    clause.namedBindings !== undefined &&
    ts.isNamedImports(clause.namedBindings) &&
    clause.namedBindings.elements.length > 0 &&
    clause.namedBindings.elements.every((element) => element.isTypeOnly))

/** The module a statement or a call loads: import, export … from, import() and require(). */
function loadedModule(node: ts.Node): string | undefined {
  let module: ts.Expression | undefined
  if (ts.isImportDeclaration(node)) {
    if (!node.importClause || !isTypesOnly(node.importClause)) module = node.moduleSpecifier
  } else if (ts.isExportDeclaration(node)) {
    if (!node.isTypeOnly) module = node.moduleSpecifier
  } else if (ts.isCallExpression(node)) {
    const { expression } = node
    const isLoad =
      expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(expression) && expression.text === 'require')
    if (isLoad) module = node.arguments[0]
  }
  return module && ts.isStringLiteralLike(module) ? module.text : undefined
}

/** `title: 'Atoms/Button'` of the file's `const meta = {…}`. */
function storyTitle(source: ts.SourceFile): string | undefined {
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue
    for (const { name, initializer } of statement.declarationList.declarations) {
      if (!ts.isIdentifier(name) || name.text !== 'meta' || !initializer) continue
      const object =
        ts.isSatisfiesExpression(initializer) || ts.isAsExpression(initializer) ? initializer.expression : initializer
      if (!ts.isObjectLiteralExpression(object)) continue
      for (const property of object.properties) {
        if (!ts.isPropertyAssignment(property) || property.name.getText(source) !== 'title') continue
        if (ts.isStringLiteralLike(property.initializer)) return property.initializer.text
      }
    }
  }
  return undefined
}

function exportedNames(source: ts.SourceFile): string[] {
  return source.statements.flatMap((statement) => {
    const isExported =
      (ts.isVariableStatement(statement) || ts.isFunctionDeclaration(statement)) &&
      statement.modifiers?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword)
    if (!isExported) return []
    if (ts.isFunctionDeclaration(statement)) return statement.name ? [statement.name.text] : []
    return statement.declarationList.declarations.flatMap(({ name }) => (ts.isIdentifier(name) ? [name.text] : []))
  })
}

export function readSource(file: string, content: string): SourceFile {
  if (!CODE.test(file)) return { imports: [], ids: [], texts: [], stories: [] }
  const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, false)
  const imports = new Set<string>()
  const ids = new Map<string, IdStart>()
  const texts: string[][] = []
  const addId = (text: string, isOpen: boolean) => {
    if (ID.test(text)) ids.set(`${text}${isOpen}`, { text, isOpen })
  }

  const visit = (node: ts.Node) => {
    const module = loadedModule(node)
    if (module !== undefined) imports.add(module)
    if (ts.isStringLiteralLike(node)) {
      addId(node.text, false)
      texts.push([node.text])
    } else if (ts.isTemplateExpression(node)) {
      addId(node.head.text, true)
      texts.push([node.head.text, ...node.templateSpans.map(({ literal }) => literal.text)])
    } else if (ts.isJsxElement(node) && node.children.some((child) => ts.isJsxText(child) && child.text.trim())) {
      const parts = node.children.map((child) => (ts.isJsxText(child) ? child.text.replace(/\s*\n\s*/g, ' ') : ''))
      texts.push(parts.length === 1 ? [parts[0].trim()] : parts)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)

  const title = file.includes('.stories.') ? storyTitle(source) : undefined
  const stories = title ? exportedNames(source).map((name) => toId(title, storyNameFromExport(name))) : []
  return { imports: [...imports], ids: [...ids.values()], texts, stories }
}

/** The endings Metro tries, for a phone that runs Android. A file for another platform counts too: it does no harm. */
const ENDINGS = [
  '',
  ...['.android', '.native', '', '.web', '.ios'].flatMap((os) =>
    ['.ts', '.tsx', '.js', '.json'].map((end) => os + end)
  ),
]

function normalize(path: string): string {
  const parts: string[] = []
  for (const part of path.split('/')) {
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  }
  return parts.join('/')
}

/** The files an import can mean: none for a package. Paths start at the repository's root. */
export function resolveImport(from: string, module: string, files: { has: (file: string) => boolean }): string[] {
  let base: string
  if (module.startsWith('@/')) base = `src/${module.slice(2)}`
  else if (module.startsWith('.')) base = normalize(`${from.split('/').slice(0, -1).join('/')}/${module}`)
  else return []
  const direct = ENDINGS.map((ending) => base + ending).filter((file) => files.has(file))
  return direct.length ? direct : ENDINGS.map((ending) => `${base}/index${ending}`).filter((file) => files.has(file))
}

export interface SourceGraph {
  files: ReadonlyMap<string, SourceFile>
  importsOf: (file: string) => readonly string[]
}

export function buildGraph(files: ReadonlyMap<string, SourceFile>): SourceGraph {
  const resolved = new Map<string, string[]>()
  for (const [file, { imports }] of files) {
    resolved.set(file, [...new Set(imports.flatMap((module) => resolveImport(file, module, files)))])
  }
  return { files, importsOf: (file) => resolved.get(file) ?? [] }
}

/** The files themselves and everything they load, however far down. */
export function reachedFrom(graph: SourceGraph, entries: Iterable<string>): Set<string> {
  const reached = new Set<string>()
  const open = [...entries].filter((file) => graph.files.has(file))
  for (let file = open.pop(); file !== undefined; file = open.pop()) {
    if (reached.has(file)) continue
    reached.add(file)
    open.push(...graph.importsOf(file))
  }
  return reached
}
