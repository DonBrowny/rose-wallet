// Which files of the app each flow runs, worked out from the code: for `--changed`.
import type { FlowParts } from './flow-files'
import { reachedFrom, type SourceGraph } from './source-graph'

/** The sheet over another app is a React root of its own, not a route (index.ts). */
export const SHARE_ROOT = 'src/screens/share-screen/share-root.tsx'
export const HOME_ROUTE = 'src/app/index.tsx'
export const ROOT_LAYOUT = 'src/app/_layout.tsx'

const isStory = (file: string) => file.includes('.stories.')
const isLayout = (file: string) => /(^|\/)_layout\.tsx$/.test(file)

/** Where a testID or a text can come from in the app: not the stories, nor the gallery around them. */
const isAppCode = (file: string) => file.startsWith('src/') && !isStory(file) && !file.startsWith('src/gallery/')

/** `src/app/(shared)/expense/[id]/index.tsx` is `expense/[id]`. */
export function routePath(file: string): string {
  return file
    .replace(/^src\/app\//, '')
    .replace(/\.tsx?$/, '')
    .split('/')
    .filter((part) => part !== 'index' && !/^\(.*\)$/.test(part))
    .join('/')
}

function opens(route: string, link: string): boolean {
  const [routeParts, linkParts] = [route, link].map((path) => path.split('/').filter(Boolean))
  return (
    routeParts.length === linkParts.length &&
    routeParts.every((part, index) => part.startsWith('[') || part === linkParts[index])
  )
}

export interface AppMap {
  graph: SourceGraph
  /** Every screen: the route files and the share sheet, each with all the files it loads. */
  screens: ReadonlyMap<string, ReadonlySet<string>>
  /** What the root layout loads: it runs in every flow. */
  root: ReadonlySet<string>
  storyFiles: ReadonlyMap<string, string>
  texts: readonly AppText[]
}

/** A text of the app, as its fixed parts (SourceFile.texts), and the file that writes it. */
export interface AppText {
  parts: readonly string[]
  file: string
}

export function mapApp(graph: SourceGraph): AppMap {
  const files = [...graph.files.keys()]
  const routes = files.filter((file) => file.startsWith('src/app/') && /\.tsx?$/.test(file) && !isLayout(file))
  return {
    graph,
    screens: new Map([...routes, SHARE_ROOT].map((route) => [route, reachedFrom(graph, [route])])),
    root: reachedFrom(graph, [ROOT_LAYOUT]),
    storyFiles: new Map([...graph.files].flatMap(([file, { stories }]) => stories.map((id) => [id, file] as const))),
    texts: [...graph.files].flatMap(([file, { texts }]) =>
      isAppCode(file) ? texts.map((parts) => ({ parts, file })) : []
    ),
  }
}

/**
 * The files that write a testID: those with the longest part of it. `scan-added-0-open` is of the file with
 * `scan-added-${index}`, and `scan-result-undo-dialog-confirm` of the one with 'scan-result-undo-dialog'. A flow's own
 * testID may be cut short as well: `settings-theme-${THEME}`.
 */
export function idOwners(graph: SourceGraph, id: string): string[] {
  const start = id.split(/\$\{|[\\.*+?()[\]|^$]/)[0]
  const isCut = start !== id
  if (!start) return []
  let longest = 0
  let owners: string[] = []
  for (const [file, { ids }] of graph.files) {
    if (!isAppCode(file)) continue
    for (const { text, isOpen } of ids) {
      const isPart = text === start || start.startsWith(isOpen ? text : `${text}-`) || (isCut && text.startsWith(start))
      const length = Math.min(text.length, start.length)
      if (!isPart || length < longest) continue
      if (length > longest) owners = []
      longest = length
      owners.push(file)
    }
  }
  return [...new Set(owners)]
}

/** With fewer letters than this a text says too little: "OK", or the ", " between two amounts. */
const LEAST_LETTERS = 4
/** "Try again" is on more screens than this, and does not tell which of them a flow is on. */
const MOST_SCREENS = 3
const lettersIn = (text: string) => text.replace(/[^\p{L}]/gu, '').length

/** The files that write a text a flow looks for. The flow's text is a pattern: `Don.t allow`, `₹[\d,]+ under pace`. */
export function textFiles(texts: readonly AppText[], pattern: string): string[] {
  if (pattern.includes('${') || lettersIn(pattern.replace(/\\./g, '')) < LEAST_LETTERS) return []
  let matches: RegExp
  try {
    matches = new RegExp(`^(?:${pattern})$`)
  } catch {
    return []
  }
  const plain = pattern.replace(/\\(.)/g, '$1')
  const isWrittenAs = (parts: readonly string[]) => {
    if (parts.length === 1) return matches.test(parts[0])
    if (!parts.some((part) => lettersIn(part) >= LEAST_LETTERS)) return false
    let from = 0
    return parts.every((part) => {
      const at = plain.indexOf(part, from)
      from = at + part.length
      return at >= 0
    })
  }
  return [...new Set(texts.flatMap(({ parts, file }) => (isWrittenAs(parts) ? [file] : [])))]
}

export interface FlowCoverage {
  screens: string[]
  /** Every file of `src` the flow runs, as far as the code tells. */
  files: Set<string>
  /** testIDs, stories and links that no file explains. */
  unknown: string[]
}

export function coverFlow(app: AppMap, flow: FlowParts, commonIds: ReadonlySet<string>): FlowCoverage {
  const { graph, screens } = app
  const screensWith = (owners: readonly string[]) =>
    [...screens].filter(([, files]) => owners.some((owner) => files.has(owner))).map(([screen]) => screen)

  const found = new Set<string>()
  const entries = new Set<string>()
  const unknown: string[] = []

  for (const story of flow.stories) {
    const file = app.storyFiles.get(story)
    if (file) entries.add(file)
    else unknown.push(story)
  }
  if (flow.sharesImages) found.add(SHARE_ROOT)
  for (const link of flow.links.filter(Boolean)) {
    const routes = [...screens.keys()].filter((screen) => opens(routePath(screen), link))
    if (routes.length) routes.forEach((route) => found.add(route))
    else unknown.push(link)
  }

  // Home's add button is the way to most screens: it says as little about a flow as the subflow that waits for it.
  const open: string[][] = []
  for (const id of flow.testIds.filter((testId) => !commonIds.has(testId))) {
    const owners = idOwners(graph, id)
    owners.forEach((owner) => entries.add(owner))
    const candidates = screensWith(owners)
    // A story's own testID is in the story, which is there already.
    if (!owners.length && !flow.stories.length && /^[\w:]/.test(id)) unknown.push(id)
    if (candidates.length === 1) found.add(candidates[0])
    else if (candidates.length) open.push(candidates)
  }
  for (const text of flow.texts) {
    const owners = textFiles(app.texts, text)
    const candidates = screensWith(owners)
    if (candidates.length === 1) {
      owners.forEach((owner) => entries.add(owner))
      // What Home says is mostly the label of a way out of it.
      if (candidates[0] !== HOME_ROUTE) found.add(candidates[0])
    } else if (candidates.length <= MOST_SCREENS && !candidates.includes(HOME_ROUTE)) {
      open.push(candidates)
    }
  }
  // Drawn by several screens: one the flow is known to open, and when there is none, any of them.
  for (const candidates of open) {
    if (!candidates.some((candidate) => found.has(candidate))) candidates.forEach((candidate) => found.add(candidate))
  }
  if (!found.size && !flow.stories.length) found.add(HOME_ROUTE)
  // The way to `expense/1/edit` is `expense/1`, so the flow has been there.
  const paths = [...found].map((screen) => `${routePath(screen)}/`)
  for (const screen of screens.keys()) {
    const path = routePath(screen)
    if (path && paths.some((longer) => longer.startsWith(`${path}/`))) found.add(screen)
  }

  return { screens: [...found].sort(), files: reachedFrom(graph, [...found, ...entries]), unknown }
}
