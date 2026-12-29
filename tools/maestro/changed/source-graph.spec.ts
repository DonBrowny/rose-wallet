import { buildGraph, reachedFrom, readSource, resolveImport } from './source-graph'

describe('readSource', () => {
  const importsOf = (code: string) => readSource('src/a.tsx', code).imports

  it('finds what a file loads: imports, exports from, require and import()', () => {
    const code = `
      import a from './a'
      import { type T, b } from '@/b'
      import './c'
      export { d } from './d'
      export * from './e'
      const f = __DEV__ ? require('@/f').F : null
      const g = () => import('./g')
      const image = <Image source={require('./receipts/coffee.png')} />
    `
    expect(importsOf(code)).toEqual(['./a', '@/b', './c', './d', './e', '@/f', './g', './receipts/coffee.png'])
  })

  it('leaves types out: they are gone when the app runs', () => {
    const code = `
      import type { A } from './a'
      import { type B, type C } from './b'
      export type { D } from './d'
      const e: typeof import('./e') | null = null
    `
    expect(importsOf(code)).toEqual([])
  })

  it('keeps the start of a testID that is made at run time', () => {
    const code =
      'const row = <View testID={`home-expense-${index}`}><Text testID="home-add" nativeID={`${id}-icon`} /></View>'
    expect(readSource('src/a.tsx', code).ids).toEqual([
      { text: 'home-expense-', isOpen: true },
      { text: 'home-add', isOpen: false },
    ])
  })

  it('keeps texts as their fixed parts', () => {
    const code =
      'const a = [`Category, ${name}`, "Try again"]; const b = <Text>{left} of 4 selected</Text>; const c = <Text>Skip</Text>'
    expect(readSource('src/a.tsx', code).texts).toEqual([
      ['Category, ', ''],
      ['Try again'],
      ['', ' of 4 selected'],
      ['Skip'],
    ])
  })

  it('gives the stories the IDs Storybook gives them', () => {
    const code = `
      const meta = { title: 'Organisms/HomeView', component: HomeView } satisfies Meta<typeof HomeView>
      export default meta
      export const NoBudget: Story = {}
      export const Page2: Story = {}
      const helper = 1
    `
    expect(readSource('src/ui/home-view.stories.tsx', code).stories).toEqual([
      'organisms-homeview--no-budget',
      'organisms-homeview--page-2',
    ])
    expect(readSource('src/ui/home-view.tsx', code).stories).toEqual([])
  })

  it('reads no code in an image', () => {
    expect(readSource('src/a.png', '')).toEqual({ imports: [], ids: [], texts: [], stories: [] })
  })
})

describe('resolveImport', () => {
  const files = new Set([
    'src/ui/button/button.tsx',
    'src/services/migrations/index.ts',
    'src/files/share.ts',
    'src/files/share.android.ts',
    'src/files/a.png',
  ])

  it('follows @/ and relative paths, index files and images', () => {
    expect(resolveImport('src/app/index.tsx', '@/ui/button/button', files)).toEqual(['src/ui/button/button.tsx'])
    expect(resolveImport('src/ui/chip/chip.tsx', '../button/button', files)).toEqual(['src/ui/button/button.tsx'])
    expect(resolveImport('src/app/index.tsx', '@/services/migrations', files)).toEqual([
      'src/services/migrations/index.ts',
    ])
    expect(resolveImport('src/files/b.ts', './a.png', files)).toEqual(['src/files/a.png'])
  })

  it('takes every platform’s file', () => {
    expect(resolveImport('src/files/b.ts', './share', files)).toEqual([
      'src/files/share.android.ts',
      'src/files/share.ts',
    ])
  })

  it('has no file for a package', () => {
    expect(resolveImport('src/files/b.ts', 'react-native', files)).toEqual([])
  })
})

describe('reachedFrom', () => {
  it('goes all the way down, also around a circle', () => {
    const file = (...imports: string[]) => readSource('a.ts', imports.map((name) => `import '${name}'`).join('\n'))
    const graph = buildGraph(
      new Map([
        ['src/a.ts', file('./b')],
        ['src/b.ts', file('./c')],
        ['src/c.ts', file('./a')],
        ['src/d.ts', file('./a')],
      ])
    )
    expect([...reachedFrom(graph, ['src/a.ts'])].sort()).toEqual(['src/a.ts', 'src/b.ts', 'src/c.ts'])
    expect([...reachedFrom(graph, ['src/gone.ts'])]).toEqual([])
  })
})
