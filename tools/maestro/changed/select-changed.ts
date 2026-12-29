// Which flows of a job a change touches, for `--changed`. Pure: files come in as paths and text.
//
// The rule: rather a flow too many than one too few. What reaches every screen (a theme, a package, the database's
// schema, the runner) selects every flow, and a file nothing here knows is named in the output.
import { isBaselineName, type MaestroJob } from '../maestro-cli'
import { coverFlow, mapApp, ROOT_LAYOUT } from './coverage'
import { commonTestIds, readFlow, type FlowParts } from './flow-files'
import { buildGraph, reachedFrom, type SourceFile } from './source-graph'

const RUNNER = 'tools/maestro/main.ts'
const BASELINES = '.maestro/visual/baselines/'
const GALLERY_ROUTE = 'src/app/gallery.tsx'
const APP_CONFIG = 'app.config.ts'
const SEEDS = 'tools/device-data/seeds/'
const SEED_LIST = `${SEEDS}index.ts`

/** Nothing a flow runs. Checked first. */
const NOT_TESTED: readonly RegExp[] = [
  /\.spec\.[jt]sx?$/,
  /\.md$/i,
  /(^|\/)__mocks__\//,
  /^src\/test-utils\//,
  /^(docs|design-handoff|design-request)\//,
  // The folders of editors, agents, git hooks and GitHub. The app's own are .maestro and .rnstorybook.
  /^\.(?!maestro\/|rnstorybook\/)[^/]+\//,
  /^(\.gitignore|\.prettier\w+|LICENSE.*|eas\.json|skills-lock\.json)$/,
  /^(eslint|jest|drizzle)\.config\.[cm]?[jt]s$/,
  /^jest-[\w-]+\.js$/,
  // Which flows run does not change what they do.
  /^tools\/maestro\/changed\//,
  // Tools no flow uses. What they make for the flows is a file of its own.
  /^tools\/(read-image|receipt-images|statement-cli)\//,
  /^tools\/device-data\/(main|check-runner|node-expo-sqlite)\.ts$/,
  /^tools\/device-data\/checks\//,
]

interface GlobalRule {
  files: RegExp
  why: string
  /** For one job only. */
  job?: MaestroJob
}

const EVERYWHERE: readonly GlobalRule[] = [
  {
    files: /^(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.npmrc|\.tool-versions)$|^patches\//,
    why: 'the packages',
  },
  { files: /^(app\.config\.ts|index\.ts|tsconfig\.json|[\w-]+\.config\.[cm]?[jt]s)$/, why: 'how the app is built' },
  { files: /^modules\//, why: 'a native module' },
  { files: /^src\/(theme\/|unistyles\.ts$)/, why: 'the themes' },
  { files: /(^|\/)_layout\.tsx$/, why: 'a layout around the screens' },
  { files: /^src\/app-start\//, why: 'the start of the app' },
  { files: /^src\/(app\/)?dev\/seed-settings\.tsx?$/, why: 'the settings of each seed', job: 'screens' },
]

const isDatabase = (file: string) => /^src\/(db|drizzle|services\/migrations)\//.test(file)

/** Parts of the runner that a visual flow has no use for: seeds, messages, shared images, the keyboard. */
const isForScreens = (file: string) => /^tools\/(device-data\/|maestro\/(keyboard|share|sms)-)/.test(file)

/** Flows, and what only they get, that the other job has. */
const isOfOtherJob = (file: string, job: MaestroJob) =>
  job === 'screens'
    ? file.startsWith('.maestro/visual/')
    : /^\.maestro\/(screens|sms|files)\//.test(file) || isForScreens(file)

/** What shares an image with Rose: for the flows with a `# share:` line. */
const isForSharing = (file: string) => /^tools\/maestro\/share-/.test(file)

export interface SelectedFlow {
  flow: string
  reasons: string[]
}

export interface Selection {
  /** The flows, in the order of their names, each with why. */
  flows: SelectedFlow[]
  total: number
  /** Changes that select every flow. */
  global: { file: string; why: string }[]
  /** Changed, and no flow of this job runs them, as far as the code tells. */
  unmapped: string[]
  /** Specs, documents and the like. */
  notTested: string[]
}

export interface Repository {
  /** The app's and the tools' code, by path from the root, and the other files beside it (images). */
  sources: ReadonlyMap<string, SourceFile>
  /** A file's text, or undefined when there is none. For the flows. */
  read: (file: string) => string | undefined
  /** The names of the files of `.maestro/<job>` and `.maestro/common`. */
  flowFiles: (folder: MaestroJob | 'common') => readonly string[]
}

/** A flow by a file it is made of, or gets from the runner. */
function flowReason(
  file: string,
  flow: FlowParts,
  seedFiles: (seed: string) => ReadonlySet<string>
): string | undefined {
  if (file === flow.files[0]) return 'the flow itself'
  if (flow.files.includes(file)) return `runs ${file.replace('.maestro/', '')}`
  const name = file.split('/').pop() ?? file
  if (file.startsWith(BASELINES)) {
    const isOurs = isBaselineName(name) && flow.stories.includes(name.replace(/-[a-zA-Z]+\.png$/, ''))
    return isOurs && flow.files[0].startsWith('.maestro/visual/') ? 'its baselines' : undefined
  }
  if (isForSharing(file) && flow.sharesImages) return `shares an image (${name})`
  if (flow.smsSets.some((set) => file === `.maestro/sms/${set}.json`)) return `messages ${name}`
  if (flow.folders.some((folder) => file.startsWith(`.maestro/files/${folder}/`))) return `file ${name}`
  if (file.startsWith('.maestro/files/') && flow.fileNames.includes(name)) return `file ${name}`
  if (flow.seed && seedFiles(flow.seed).has(file)) return `seed ${flow.seed}`
  return undefined
}

const SHORT = [/^src\/(ui\/(atoms|molecules|organisms)|screens|services|utils|hooks|app)\//, /^src\//]
const shortName = (file: string) => file.replace(SHORT.find((start) => start.test(file)) ?? '', '')

export function selectChanged(repository: Repository, job: MaestroJob, changed: readonly string[]): Selection {
  const graph = buildGraph(repository.sources)
  const app = mapApp(graph)
  const commonIds = commonTestIds(
    repository
      .flowFiles('common')
      .filter((name) => name.endsWith('.yaml'))
      .map((name) => repository.read(`.maestro/common/${name}`) ?? '')
  )
  const names = repository
    .flowFiles(job)
    .filter((name) => name.endsWith('.yaml') && !name.startsWith('_'))
    .toSorted()
  const flows = names.map((name) => {
    const parts = readFlow(`.maestro/${job}/${name}`, repository.read)
    return { name, parts, covered: coverFlow(app, parts, commonIds).files }
  })

  const notTested = changed.filter((file) => NOT_TESTED.some((pattern) => pattern.test(file)))
  const tested = changed.filter((file) => !notTested.includes(file))

  // What the root layout loads runs in every flow. Where screens load it too, the flows of those screens are enough.
  const onScreens = new Set([...app.screens.values()].flatMap((files) => [...files]))
  const runner = reachedFrom(graph, [RUNNER])
  // The frame around each story: the route, its screen and the theme buttons.
  const gallery = reachedFrom(graph, [GALLERY_ROUTE])
  const isGallery = (file: string) =>
    file.startsWith('.rnstorybook/') ||
    (gallery.has(file) && (file === GALLERY_ROUTE || file.startsWith('src/gallery/')))
  // The icon and the splash screen are named in the app's config, and in no code.
  const inConfig = new Set((graph.files.get(APP_CONFIG)?.texts ?? []).map(([text]) => text.replace(/^\.\//, '')))
  const whyGlobal = (file: string): string | undefined => {
    const rule = EVERYWHERE.find(({ files, job: only }) => files.test(file) && (!only || only === job))
    if (rule) return rule.why
    if (inConfig.has(file)) return 'how the app is built'
    // A story has no database: for the visual flows its files count where a story loads them.
    if (isDatabase(file)) return job === 'screens' ? 'the database and its migrations' : undefined
    if (file.startsWith('tools/')) {
      const isElsewhere = file.startsWith(SEEDS) || isForSharing(file) || (job === 'visual' && isForScreens(file))
      return runner.has(file) && !isElsewhere ? 'the runner of the flows' : undefined
    }
    if (file.startsWith('src/') && app.root.has(file) && !onScreens.has(file)) return `loaded by ${ROOT_LAYOUT}`
    if (job === 'visual' && isGallery(file)) return 'the gallery'
    return undefined
  }
  const global = tested.flatMap((file) => {
    const why = whyGlobal(file)
    return why ? [{ file, why }] : []
  })

  const seedFiles = (seed: string) => {
    const files = [...graph.files].filter(
      ([file, { ids }]) => file.startsWith(SEEDS) && file !== SEED_LIST && ids.some(({ text }) => text === seed)
    )
    return new Set(
      [
        ...reachedFrom(
          graph,
          files.map(([file]) => file)
        ),
      ].filter((file) => file.startsWith('tools/'))
    )
  }
  // The list of the seeds changes with each new seed, and that seed's own flows are enough then.
  const isSeedListAlone =
    tested.includes(SEED_LIST) && !tested.some((file) => file.startsWith(SEEDS) && file !== SEED_LIST)

  const mapped = new Set(global.map(({ file }) => file))
  const selected = flows.flatMap(({ name, parts, covered }) => {
    const reasons = tested.flatMap((file) => {
      const reason =
        flowReason(file, parts, seedFiles) ??
        (covered.has(file) ? shortName(file) : undefined) ??
        (parts.stories.length && isGallery(file) ? 'the gallery' : undefined) ??
        (file === SEED_LIST && isSeedListAlone && parts.seed ? 'the list of seeds' : undefined)
      if (reason) mapped.add(file)
      return reason ? [reason] : []
    })
    return reasons.length ? [{ flow: name, reasons: [...new Set(reasons)] }] : []
  })

  const everyFlow = names.map((flow) => ({
    flow,
    reasons: [...global.map(({ file }) => file), ...(selected.find((one) => one.flow === flow)?.reasons ?? [])],
  }))
  return {
    flows: global.length ? everyFlow : selected,
    total: names.length,
    global,
    unmapped: tested.filter(
      (file) => !mapped.has(file) && !isOfOtherJob(file, job) && !(file === SEED_LIST && !isSeedListAlone)
    ),
    notTested,
  }
}
