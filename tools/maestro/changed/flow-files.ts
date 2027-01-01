// What a Maestro flow is made of and what it touches, for `--changed`. Pure: it reads files through `read`.
import { flowFiles, flowSeed, flowShare, flowSms, flowThen, headerOf } from '../maestro-cli'

export interface FlowParts {
  /** The flow's own file and every file it runs, from the repository's root. */
  files: string[]
  seed?: string
  /** `.maestro/sms/<name>.json` */
  smsSets: string[]
  /** `.maestro/files/<folder>` */
  folders: string[]
  /** Files of `.maestro/files` it names, by their file name. */
  fileNames: string[]
  sharesImages: boolean
  /** Stories it opens. */
  stories: string[]
  /** Paths of the app it opens by link, without the query: `expense/1`. */
  links: string[]
  testIds: string[]
  texts: string[]
}

const FILE_LINE = /(?:runFlow|runScript|file):\s*['"]?([\w./-]+\.(?:yaml|js))/g
const STORY_LINE = /STORY:\s*['"]?([a-z0-9-]+--[a-z0-9-]+)/g
const LINK = /rosewallet:\/\/([^'"\s]*)/g
const ID_LINE = /\bid:\s*(?:'([^']*)'|"([^"]*)"|([^\s'"},]+))/g
const TEXT_LINE =
  /(?:tapOn|assertVisible|assertNotVisible|visible|notVisible|text|element|TEXT|TITLE):\s*(?:'((?:[^']|'')*)'|"([^"]*)")/g
const MADE_UP_FILE = /[\w-]+\.(?:png|jpg|csv|xlsx)\b/g

const allOf = (pattern: RegExp, text: string) =>
  [...text.matchAll(pattern)].map((match) => match.slice(1).find((group) => group !== undefined) ?? match[0])

const unique = <T>(values: readonly T[]) => [...new Set(values)]

/** The flow's steps: comments say what a flow does not do as often as what it does. */
const withoutComments = (content: string) => content.replace(/^\s*#.*$/gm, '')

function resolve(from: string, file: string): string {
  const parts = from.split('/').slice(0, -1)
  for (const part of file.split('/')) {
    if (part === '..') parts.pop()
    else if (part !== '.') parts.push(part)
  }
  return parts.join('/')
}

/** Files every flow may pass through on its way: what they touch says nothing about the flow that runs them. */
export const isCommonFile = (file: string) => file.startsWith('.maestro/common/')

function touched(contents: readonly string[]) {
  const steps = contents.map(withoutComments).join('\n')
  // A link may have an expression of the flow's env: as a whole part of the path (`expense/${EXPENSE}`) it is a value
  // of it, and after a route (`dev/receipt-files${QUERY}`) it is not part of the route.
  const links = allOf(LINK, steps).map(
    (link) =>
      link
        .replace(/^\/+/, '')
        .replace(/\/\$\{[^}/?]*\}(?=[/?]|$)/g, '/1')
        .split('${')[0]
  )
  return {
    stories: unique([
      ...allOf(STORY_LINE, steps),
      ...links.flatMap((link) => /^gallery\?story=([a-z0-9-]+)/.exec(link)?.[1] ?? []),
    ]),
    links: unique(
      links.map((link) => link.split('?')[0]).filter((link) => !/^(gallery|expo-development-client)\b/.test(link))
    ),
    testIds: unique(allOf(ID_LINE, steps)),
    texts: unique(allOf(TEXT_LINE, steps).map((text) => text.replace(/''/g, "'"))),
  }
}

/** `read` gives a file's text, or undefined when there is none. */
export function readFlow(flow: string, read: (file: string) => string | undefined): FlowParts {
  const contents = new Map<string, string>()
  const missing: string[] = []
  const open = [flow]
  for (let file = open.pop(); file !== undefined; file = open.pop()) {
    if (contents.has(file)) continue
    const content = read(file)
    if (content === undefined) {
      missing.push(file)
      continue
    }
    contents.set(file, content)
    if (!file.endsWith('.yaml')) continue
    const from = file
    const then = flowThen(content)?.flow
    open.push(
      ...[...allOf(FILE_LINE, withoutComments(content)), ...(then ? [then] : [])].map((name) => resolve(from, name))
    )
  }

  const header = headerOf(contents.get(flow) ?? '')
  const sms = flowSms(header)
  const own = [...contents]
    .filter(([file]) => file.endsWith('.yaml') && !isCommonFile(file))
    .map(([, content]) => content)
  return {
    files: [...contents.keys(), ...missing],
    seed: flowSeed(header),
    smsSets: sms ? [sms.set] : [],
    folders: flowFiles(header),
    fileNames: unique([
      ...own.flatMap((content) => allOf(MADE_UP_FILE, withoutComments(content))),
      ...flowShare(header),
    ]),
    sharesImages: flowShare(header).length > 0,
    ...touched(own),
  }
}

/** The testIDs of the common subflows: `home-add`, which they wait for. */
export function commonTestIds(contents: readonly string[]): Set<string> {
  return new Set(touched(contents).testIds)
}
