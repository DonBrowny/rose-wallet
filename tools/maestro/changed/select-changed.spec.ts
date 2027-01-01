import * as path from 'path'
import { mapApp, coverFlow, idOwners, routePath, textFiles } from './coverage'
import { readRepository, splitPaths } from './changed-files'
import { commonTestIds, readFlow } from './flow-files'
import { selectChanged, type Repository } from './select-changed'
import { selectionLines } from './selection-lines'
import { buildGraph, readSource } from './source-graph'

const SOURCES: Record<string, string> = {
  'app.config.ts': "export default { icon: './src/assets/icon.png' }",
  'src/assets/icon.png': '',
  'src/app/_layout.tsx': "import '@/ui/start-screen'; import '@/ui/toast'",
  'src/app/index.tsx': "import '@/screens/home-screen'",
  'src/app/gallery.tsx': "require('@/gallery/gallery')",
  'src/app/(shared)/expense/[id]/index.tsx': "import '@/screens/detail-screen'",
  'src/app/(shared)/expense/[id]/edit.tsx': "import '@/screens/edit-screen'",
  'src/app/(shared)/history.tsx': "import '@/screens/history-screen'",
  'src/screens/share-screen/share-root.tsx': "import '@/ui/keypad'",
  'src/screens/home-screen.tsx':
    "import { useMonth } from '@/hooks/use-month'; import '@/ui/toast'; const a = ['home-add', 'home-gauge', 'See the whole month']",
  'src/screens/detail-screen.tsx': "import '@/ui/keypad'; const a = ['detail-amount', 'Delete this expense']",
  'src/screens/edit-screen.tsx': "import '@/ui/keypad'; const a = 'edit-save'",
  'src/screens/history-screen.tsx': "const a = 'Six months at a glance'; const b = `Category, ${name}`",
  'src/hooks/use-month.ts': '',
  'src/hooks/use-nothing.ts': '',
  'src/db/schema.ts': '',
  'src/theme/light.ts': '',
  'src/ui/start-screen.tsx': '',
  'src/ui/toast.tsx': '',
  'src/ui/keypad.tsx': "export function Keypad({ testID = 'keypad' }) { return <View testID={`${testID}-${key}`} /> }",
  'src/ui/keypad.stories.tsx': "import './keypad'; const meta = { title: 'Atoms/Keypad' }; export const Page = {}",
  'src/gallery/gallery.tsx': '',
  'tools/maestro/main.ts': "import '../device-data/device'; import './share-image'; import '../device-data/seeds'",
  'tools/maestro/share-image.ts': '',
  'tools/device-data/device.ts': '',
  'tools/device-data/seeds/index.ts': "import './standard'; import './review'",
  'tools/device-data/seeds/standard.ts': "export const standard = { name: 'standard' }",
  'tools/device-data/seeds/review.ts':
    "import { standard } from './standard'; export const review = { name: 'review' }",
}

const flow = (header: string, steps: string) => `${header}\nappId: com.rosewallet.app\n---\n${steps}`
const FLOWS: Record<string, string> = {
  '.maestro/common/open-home.yaml': flow('', "- assertVisible:\n    id: 'home-add'"),
  '.maestro/screens/_open.yaml': flow('', '- runFlow: ../common/open-home.yaml'),
  '.maestro/screens/edit.yaml': flow('# seed: review', "- runFlow: _open.yaml\n- tapOn:\n    id: 'edit-save'"),
  '.maestro/screens/history.yaml': flow(
    '# seed: standard\n# sms: bank',
    "- tapOn:\n    id: 'home-add'\n- assertVisible: 'Six months at a glance'"
  ),
  '.maestro/screens/home.yaml': flow('', '- runFlow: ../common/open-home.yaml'),
  '.maestro/screens/keypad.yaml': flow('# share: receipt.png', "- tapOn:\n    id: 'keypad-1'"),
  '.maestro/visual/keypad.yaml': flow('', '- runFlow:\n    env:\n      STORY: atoms-keypad--page'),
}

const repository: Repository = {
  sources: new Map(Object.entries(SOURCES).map(([file, code]) => [file, readSource(file, code)])),
  read: (file) => FLOWS[file],
  flowFiles: (folder) =>
    Object.keys(FLOWS)
      .filter((file) => file.startsWith(`.maestro/${folder}/`))
      .map((file) => path.basename(file)),
}

const picks = (job: 'screens' | 'visual', ...changed: string[]) =>
  selectChanged(repository, job, changed).flows.map(({ flow: name }) => name)

describe('selectChanged', () => {
  it('picks the flows on the screens that load a changed file', () => {
    expect(picks('screens', 'src/hooks/use-month.ts')).toEqual(['home.yaml'])
    expect(picks('screens', 'src/screens/edit-screen.tsx')).toEqual(['edit.yaml'])
    expect(picks('visual', 'src/screens/edit-screen.tsx')).toEqual([])
  })

  it('knows a screen by a text only it has', () => {
    expect(picks('screens', 'src/screens/history-screen.tsx')).toEqual(['history.yaml'])
  })

  it('takes a flow on a page below another to have been on that one', () => {
    expect(picks('screens', 'src/screens/detail-screen.tsx')).toEqual(['edit.yaml'])
  })

  it('does not count the button every flow passes', () => {
    expect(picks('screens', 'src/screens/home-screen.tsx')).toEqual(['home.yaml'])
  })

  it('picks the flows that show a story of it', () => {
    expect(picks('visual', 'src/ui/keypad.tsx')).toEqual(['keypad.yaml'])
    expect(picks('visual', 'src/ui/keypad.stories.tsx')).toEqual(['keypad.yaml'])
  })

  it('picks the flows a changed flow file is part of', () => {
    expect(picks('screens', '.maestro/screens/_open.yaml')).toEqual(['edit.yaml'])
    expect(picks('screens', '.maestro/common/open-home.yaml')).toEqual(['edit.yaml', 'home.yaml'])
    expect(picks('visual', '.maestro/visual/baselines/atoms-keypad--page-dark.png')).toEqual(['keypad.yaml'])
    expect(picks('screens', '.maestro/sms/bank.json')).toEqual(['history.yaml'])
    expect(picks('screens', '.maestro/files/screenshots/receipt.png')).toEqual(['keypad.yaml'])
    expect(picks('screens', 'tools/maestro/share-image.ts')).toEqual(['keypad.yaml'])
  })

  it('picks the flows of a seed, and of the seeds made from it', () => {
    expect(picks('screens', 'tools/device-data/seeds/standard.ts')).toEqual(['edit.yaml', 'history.yaml'])
    expect(picks('screens', 'tools/device-data/seeds/review.ts')).toEqual(['edit.yaml'])
  })

  it('leaves the list of seeds to the seed that changed with it, and else picks every flow with a seed', () => {
    const list = 'tools/device-data/seeds/index.ts'
    expect(picks('screens', list, 'tools/device-data/seeds/review.ts')).toEqual(['edit.yaml'])
    expect(picks('screens', list)).toEqual(['edit.yaml', 'history.yaml'])
  })

  it.each([
    'package.json',
    'pnpm-lock.yaml',
    'metro.config.js',
    'babel.config.js',
    'app.config.ts',
    'index.ts',
    'modules/rose-sms-reader/android/build.gradle',
    'src/theme/light.ts',
    'src/unistyles.ts',
    'src/app/_layout.tsx',
    'src/app/(shared)/_layout.tsx',
    'src/app-start/app-start.tsx',
    'src/ui/start-screen.tsx',
    'src/assets/icon.png',
    'tools/maestro/main.ts',
  ])('picks every flow of both jobs for %s, and names it', (file) => {
    for (const job of ['screens', 'visual'] as const) {
      const { flows, total, global } = selectChanged(repository, job, [file])
      expect(flows).toHaveLength(total)
      expect(global.map((one) => one.file)).toEqual([file])
    }
  })

  it.each(['src/db/schema.ts', 'src/drizzle/0013_new.sql', 'src/dev/seed-settings.ts', 'tools/device-data/device.ts'])(
    'picks every screen flow for %s, and no visual flow: a story has no database and no seed',
    (file) => {
      expect(picks('screens', file)).toHaveLength(4)
      expect(picks('visual', file)).toEqual([])
    }
  )

  it('picks every visual flow for the gallery', () => {
    expect(picks('visual', 'src/gallery/gallery.tsx')).toEqual(['keypad.yaml'])
    expect(picks('visual', '.rnstorybook/preview.tsx')).toEqual(['keypad.yaml'])
    expect(picks('screens', 'src/gallery/gallery.tsx')).toEqual([])
  })

  it('picks nothing for specs, documents and other tools', () => {
    const changed = [
      'src/hooks/use-month.spec.ts',
      'CLAUDE.md',
      '.maestro/sms/README.md',
      '.github/workflows/test.yml',
      'eslint.config.js',
      'tools/statement-cli/main.ts',
      'tools/maestro/changed/coverage.ts',
    ]
    expect(selectChanged(repository, 'screens', changed)).toMatchObject({ flows: [], unmapped: [], notTested: changed })
  })

  it('names what no flow runs, and what it does not know', () => {
    const changed = ['src/hooks/use-nothing.ts', 'src/gone.ts', 'strange.bin', '.maestro/release/smoke.yaml']
    expect(selectChanged(repository, 'screens', changed)).toMatchObject({ flows: [], unmapped: changed })
  })
})

describe('coverage', () => {
  const app = mapApp(buildGraph(repository.sources))

  it('gives a testID to the file with the longest part of it', () => {
    const graph = buildGraph(
      new Map([
        ['src/a.tsx', readSource('src/a.tsx', "const a = 'review'")],
        ['src/b.tsx', readSource('src/b.tsx', 'const b = `review-item-${index}`')],
        ['src/c.stories.tsx', readSource('src/c.stories.tsx', "const c = 'review-item-0-add'")],
      ])
    )
    expect(idOwners(graph, 'review-item-0-add')).toEqual(['src/b.tsx'])
    expect(idOwners(graph, 'review-card')).toEqual(['src/a.tsx'])
    expect(idOwners(graph, 'review-item-${INDEX}')).toEqual(['src/b.tsx'])
    expect(idOwners(graph, 'reviewer')).toEqual([])
  })

  it('finds a text by its pattern, and by its fixed parts', () => {
    expect(textFiles(app.texts, 'Six months .t a glance')).toEqual(['src/screens/history-screen.tsx'])
    expect(textFiles(app.texts, 'Category, Utilities')).toEqual(['src/screens/history-screen.tsx'])
    expect(textFiles(app.texts, '.*')).toEqual([])
    expect(textFiles(app.texts, '${TITLE} months at a glance')).toEqual([])
  })

  it('reads a route from its file', () => {
    expect(routePath('src/app/(shared)/expense/[id]/index.tsx')).toBe('expense/[id]')
    expect(routePath('src/app/index.tsx')).toBe('')
  })
})

describe('selectionLines', () => {
  const lines = (changed: string[], flows?: string[]) => {
    const selection = selectChanged(repository, 'screens', changed)
    return selectionLines(selection, {
      job: 'screens',
      flows: flows ?? selection.flows.map((one) => one.flow),
      base: 'origin/main',
      since: '6148cd82aaaa',
      changed: changed.length,
    })
  }

  it('says why each flow runs, and what no flow runs', () => {
    expect(lines(['src/screens/edit-screen.tsx', 'src/hooks/use-nothing.ts', 'README.md'])).toEqual([
      '3 changed files since origin/main (6148cd82), 1 of them specs, documents and the like.',
      'No screen flow runs these, as far as the code tells:',
      '  src/hooks/use-nothing.ts',
      '1 of 4 screen flows to run:',
      '  edit.yaml  edit-screen.tsx',
    ])
  })

  it('says which file touches every flow', () => {
    expect(lines(['package.json']).slice(1, 4)).toEqual([
      'Every screen flow is touched:',
      '  package.json (the packages)',
      '4 of 4 screen flows to run:',
    ])
  })

  it('says that nothing is touched, and what the names given leave out', () => {
    expect(lines(['README.md']).at(-1)).toBe('0 of 4 screen flows to run.')
    expect(lines(['tools/device-data/seeds/standard.ts'], ['edit.yaml']).at(-1)).toBe(
      '1 more flow touched, left out by the names given.'
    )
  })
})

it('splitPaths takes git’s -z output, with any name in it', () => {
  expect(splitPaths('a b.ts\0src/é.ts\0')).toEqual(['a b.ts', 'src/é.ts'])
  expect(splitPaths('')).toEqual([])
})

// The flows and the code as they are. A testID, link or story that leads nowhere would silently leave a screen out of
// what --changed picks. When this fails, the flow has a typo, or the code writes the testID in a way coverage.ts does
// not read.
describe('this repository', () => {
  const real = readRepository(path.resolve(__dirname, '../../..'))
  const app = mapApp(buildGraph(real.sources))
  const commonIds = commonTestIds(
    real.flowFiles('common').map((name) => (name.endsWith('.yaml') ? (real.read(`.maestro/common/${name}`) ?? '') : ''))
  )
  const touches = (job: 'screens' | 'visual', file: string) =>
    selectChanged(real, job, [file]).flows.map(({ flow: name }) => name)

  it.each(['screens', 'visual'] as const)('leads from every %s flow to the code it runs', (job) => {
    const flows = real.flowFiles(job).filter((name) => name.endsWith('.yaml') && !name.startsWith('_'))
    const lost = flows.flatMap((name) => {
      const parts = readFlow(`.maestro/${job}/${name}`, real.read)
      const missing = parts.files.filter((file) => real.read(file) === undefined)
      const { unknown, files } = coverFlow(app, parts, commonIds)
      return unknown.length || missing.length || !files.size ? [{ name, unknown, missing }] : []
    })
    expect(lost).toEqual([])
  })

  it('loads nothing by a path that is made at run time', () => {
    const paths = [...real.sources.keys()].filter((file) => file.startsWith('src/') && /\.tsx?$/.test(file))
    const made = paths.filter((file) => /\b(require|import)\((?!\s*['"])/.test(real.read(file) ?? ''))
    expect(made).toEqual([])
  })

  it('picks the flows of one screen for the file of that screen', () => {
    expect(touches('screens', 'src/screens/about-screen/about-screen.tsx')).toContain('settings-seeded.yaml')
    expect(touches('screens', 'src/screens/about-screen/about-screen.tsx')).not.toContain('merchants-seeded.yaml')
    expect(touches('screens', 'src/ui/organisms/merchant-view/merchant-view.tsx')).toContain('merchants-seeded.yaml')
    expect(touches('visual', 'src/ui/organisms/merchant-view/merchant-view.tsx')).toEqual(['merchant-view.yaml'])
  })
})
