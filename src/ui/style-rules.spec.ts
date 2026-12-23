import { dark } from '@/theme/dark'
import { extraDark } from '@/theme/extra-dark'
import { light } from '@/theme/light'
import { readdirSync, readFileSync } from 'fs'
import path from 'path'

// The style rules of the app (see README.md): colours, font families, radii and shadows come from the theme. Layout
// numbers are allowed. They hold in all of src, except in the three theme files, which give the values, and in SQL and
// JSON. Specs are not checked: they compare against theme values.
// CI runs this spec with the other tests (`pnpm test`), so a pull request that breaks a rule fails.

const root = path.join(__dirname, '..')

/** The only files that hold values. */
const THEME_FILES = ['theme/light.ts', 'theme/dark.ts', 'theme/extra-dark.ts']

/** Where one of the rules below does not hold, with the reason. The colour rules have no exception. */
const NOT_CHECKED: { files: RegExp; rules: string[]; reason: string }[] = [
  {
    files: /^gallery\/(gallery|theme-switch)\.styles\.ts$/,
    rules: ['font weight', 'font size number', 'radius number'],
    reason: "The gallery's own bar and notice are not part of the design, and look the same in every theme.",
  },
  {
    files: /^theme\/expense-tokens\.ts$/,
    rules: ['radius number'],
    reason: "The radius of the budget gauge's arc: a size, not a corner.",
  },
  {
    files: /^theme\/scales\.ts$/,
    rules: ['font size number'],
    reason: 'The type scale itself.',
  },
]

/**
 * The files in src that may call useUnistyles(), each with its reason. Styles read the theme inside
 * StyleSheet.create; a file goes here only when a value has to reach a prop in render. Add the file and
 * the reason in the same pull request that needs it.
 */
const USE_UNISTYLES_ALLOWED: Record<string, string> = {
  'ui/atoms/icon/icon.tsx': 'A Lucide icon takes its colour as a prop, and Icon is the one place that resolves it.',
  'ui/organisms/coachmark-layer/coachmark-layer.tsx':
    'It reads the name of the theme, not a style: an open tip is measured again when the theme changes.',
  'theme/theme-root/theme-root.tsx':
    'It gives the theme to what no stylesheet reaches: the window, the Stack, the system bars, Android dialogs.',
  'gallery/theme-switch.tsx': 'It reads the name of the theme, to mark its button and mount the story again.',
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(file)
    if (!/\.tsx?$/.test(entry.name) || /\.spec\.tsx?$/.test(entry.name)) return []
    return [file]
  })
}

const colorTokens = new Set(Object.keys(light.colors))

// A colour given as a string, unless the string names a theme colour (an Icon colour, for one).
function hasNamedColor(line: string): boolean {
  return [...line.matchAll(/[cC]olor\s*[:=]\s*\{?\s*['"`]([^'"`]*)['"`]/g)].some(([, value]) => !colorTokens.has(value))
}

// Every font the themes name, by family: 'Fraunces', 'SpaceGrotesk', 'IBMPlexMono'… plus the generic
// families React Native knows. A string that names one, with or without its weight suffix and spaces
// ('Inter_500Medium', 'Space Grotesk'), is a font chosen outside Text.
const fontFamilies = new Set(
  [light, dark, extraDark]
    .flatMap(({ fonts }) => [...Object.values(fonts.display), ...Object.values(fonts.body), fonts.mono])
    .map((font) => font.split('_')[0].toLowerCase())
    .concat(['monospace', 'serif', 'sans-serif', 'system'])
)

function hasFontFamilyName(line: string): boolean {
  return [...line.matchAll(/['"`]([^'"`]+)['"`]/g)].some(([, value]) =>
    fontFamilies.has(value.replace(/\s+/g, '').split('_')[0].toLowerCase())
  )
}

type Rule = RegExp | ((line: string) => boolean)

const rules: [string, Rule][] = [
  // Also inside a longer string, such as a shadow's. `#126` in a string would be caught too: write it in a comment.
  ['hex colour', /['"`][^'"`]*#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b[^'"`]*['"`]/],
  ['rgb or hsl colour', /\b(rgba?|hsla?)\(/],
  ['colour given by name', hasNamedColor],
  ['font family', /fontFamily\s*:\s*['"`]/],
  ['font family name', hasFontFamilyName],
  ['font weight', /fontWeight\s*:/],
  ['font size number', /fontSize\s*:\s*\d/],
  ['radius number', /[rR]adius\s*:\s*-?\d/],
  ['shadow or elevation', /(boxShadow\s*:\s*['"`]|shadow(Color|Opacity|Radius|Offset)\s*:|elevation\s*:\s*\d)/],
]

function breaks(rule: Rule, line: string): boolean {
  return typeof rule === 'function' ? rule(line) : rule.test(line)
}

// Comment lines are left out: a comment may name a colour or a font to explain a choice.
function codeLines(source: string): { line: string; number: number }[] {
  return source
    .split('\n')
    .map((line, index) => ({ line: line.trim(), number: index + 1 }))
    .filter(({ line }) => !line.startsWith('//') && !line.startsWith('*') && !line.startsWith('/*'))
}

function importsUseUnistyles(source: string): boolean {
  return /import\s*\{[^}]*\buseUnistyles\b[^}]*\}\s*from\s*['"]react-native-unistyles['"]/.test(source)
}

/**
 * The files in src that may import a text input of React Native's, Gesture Handler's or @gorhom/bottom-sheet's, each
 * with its reason. Everything else uses the inputs of text-field.tsx: they end the keyboard's session when they are
 * removed, and without that Android's Back can be lost (see keyboard-session.tsx).
 */
const TEXT_INPUT_ALLOWED: Record<string, string> = {
  'ui/atoms/text-field/text-field.tsx': 'It wraps them, for the whole app.',
  'ui/atoms/text-field/keyboard-session.tsx': 'It asks React Native which input has the focus, and draws none.',
}

// `import { TextInput }` and `export { TextInput } from`, also renamed or among other names; `RN.TextInput` from a
// namespace import, and `const { TextInput } = RN`. Types are fine.
function usesTextInput(source: string): boolean {
  const code = codeLines(source)
    .map(({ line }) => line)
    .join('\n')
  const lists = [
    ...code.matchAll(/\b(?:import|export)\s+(?!type\b)[^'"{};]*\{([^}]*)\}\s*from/g),
    ...code.matchAll(/\b(?:const|let|var)\s*\{([^}]*)\}\s*=/g),
  ]
  const named = lists.some(([, names]) =>
    names.split(',').some((name) => /^\s*(TextInput|BottomSheetTextInput)\b/.test(name))
  )
  return named || /\w\.(TextInput|BottomSheetTextInput)\b/.test(code)
}

const files = sourceFiles(root).map((file) => ({
  name: path.relative(root, file).split(path.sep).join('/'),
  source: readFileSync(file, 'utf8'),
}))

function holdsIn(ruleName: string, file: string): boolean {
  if (THEME_FILES.includes(file)) return false
  return !NOT_CHECKED.some(({ files, rules }) => files.test(file) && rules.includes(ruleName))
}

describe('the style rules', () => {
  it.each(['ui/', 'screens/', 'app/', 'theme/', 'gallery/', 'utils/'])('look at src/%s', (folder) => {
    expect(files.some(({ name }) => name.startsWith(folder))).toBe(true)
  })

  it('leave out only what still needs it', () => {
    const breaking = (file: string, ruleName: string) =>
      files.some(({ name, source }) => {
        const rule = rules.find(([name]) => name === ruleName)![1]
        return new RegExp(file).test(name) && codeLines(source).some(({ line }) => breaks(rule, line))
      })
    const unused = NOT_CHECKED.flatMap(({ files, rules }) => rules.filter((name) => !breaking(files.source, name)))

    expect(unused).toEqual([])
    expect(THEME_FILES.filter((file) => !breaking(`^${file}$`, 'hex colour'))).toEqual([])
  })

  it.each(rules)('find no %s literal', (ruleName, rule) => {
    const offenders = files.flatMap(({ name, source }) =>
      (holdsIn(ruleName, name) ? codeLines(source) : [])
        .filter(({ line }) => breaks(rule, line))
        .map(({ line, number }) => `${name}:${number}  ${line}`)
    )

    expect(offenders).toEqual([])
  })

  it('find useUnistyles only in the files listed with a reason', () => {
    const offenders = files
      .filter(({ name, source }) => importsUseUnistyles(source) && !(name in USE_UNISTYLES_ALLOWED))
      .map(({ name }) => name)

    expect(offenders).toEqual([])
  })

  it('list only files that still call useUnistyles', () => {
    const stale = Object.keys(USE_UNISTYLES_ALLOWED).filter(
      (name) => !files.some((file) => file.name === name && importsUseUnistyles(file.source))
    )

    expect(stale).toEqual([])
  })
})

describe('text inputs', () => {
  const users = files.filter(({ source }) => usesTextInput(source)).map(({ name }) => name)

  it('come from text-field.tsx, except in the files listed with a reason', () => {
    expect(users.filter((name) => !(name in TEXT_INPUT_ALLOWED))).toEqual([])
  })

  it('lists only files that still use one', () => {
    expect(Object.keys(TEXT_INPUT_ALLOWED).filter((name) => !users.includes(name))).toEqual([])
  })
})

// The rules themselves: each one catches a line planted to break it, and lets a clean line through.
describe('the style rules catch', () => {
  const planted: Record<string, string[]> = {
    'hex colour': ["backgroundColor: '#1c6cff',", 'color: "#fff",', "const ring = '0 0 0 1px #cac0b0'"],
    'rgb or hsl colour': ["shadowColor: 'rgba(0,0,0,.2)',", 'color: hsl(210, 50%, 40%),'],
    'colour given by name': ["color: 'white',", "<Icon icon={Plus} color='red' />"],
    'font family': ["fontFamily: 'Inter_400Regular',", 'fontFamily: `Fraunces`,'],
    'font family name': [
      "const display = 'Fraunces_500Medium'",
      "family: 'Space Grotesk',",
      "{ font: 'monospace' }",
      "const mono = 'IBMPlexMono_500Medium'",
    ],
    'font weight': ["fontWeight: '600',", 'fontWeight: 500,'],
    'font size number': ['fontSize: 14,'],
    'radius number': ['borderRadius: 12,', 'borderTopLeftRadius: 8,'],
    'shadow or elevation': ["boxShadow: '0 1px 2px black',", 'shadowOpacity: 0.2,', 'elevation: 4,'],
  }
  const clean = [
    'backgroundColor: theme.colors.surface1,',
    "<Icon icon={Plus} color='iconSubtle' />",
    'borderRadius: theme.radius.md,',
    '...theme.elevation.dialog,',
    "accessibilityLabel: 'Interest earned',",
    '<Text>Fraunces has no tabular digits</Text>',
    'paddingHorizontal: 16,',
  ]

  it.each(rules)('a planted %s', (name, rule) => {
    expect(planted[name]?.length).toBeGreaterThan(0)
    for (const line of planted[name]) expect([line, breaks(rule, line)]).toEqual([line, true])
    for (const line of clean) expect([line, breaks(rule, line)]).toEqual([line, false])
  })

  it('a useUnistyles import, with other names beside it', () => {
    expect(importsUseUnistyles("import { useUnistyles } from 'react-native-unistyles'")).toBe(true)
    expect(importsUseUnistyles("import { StyleSheet, useUnistyles } from 'react-native-unistyles'")).toBe(true)
    expect(importsUseUnistyles("import {\n  useUnistyles,\n  withUnistyles,\n} from 'react-native-unistyles'")).toBe(
      true
    )
    expect(importsUseUnistyles("import { withUnistyles } from 'react-native-unistyles'")).toBe(false)
  })

  it.each([
    ["import { TextInput } from 'react-native'", true],
    ["import {\n  Pressable,\n  TextInput as Input,\n} from 'react-native'", true],
    ["import { BottomSheetTextInput } from '@gorhom/bottom-sheet'", true],
    ["import * as RN from 'react-native'\nconst input = <RN.TextInput />", true],
    ["export { TextInput } from 'react-native'", true],
    ["export { View, TextInput as Input } from 'react-native'", true],
    ["import * as RN from 'react-native'\nconst { TextInput } = RN", true],
    ["import * as RN from 'react-native'\nconst {\n  View,\n  TextInput: Input,\n} = RN", true],
    ["const { TextInput } = require('react-native')", true],
    ["import RN, { TextInput } from 'react-native'", true],
    ["export type { TextInput } from 'react-native'", false],
    ["export { ThemedTextInput } from '@/ui/atoms/text-field/text-field'", false],
    ['const { TextInputProps } = props', false],
    ["import { type TextInput, type TextInputProps, View } from 'react-native'", false],
    ["import type { TextInput } from 'react-native'", false],
    ["import { ThemedTextInput } from '@/ui/atoms/text-field/text-field'", false],
    ["// not React Native's own: RN.TextInput", false],
  ])('a text input of a library: %j', (source, caught) => {
    expect(usesTextInput(source)).toBe(caught)
  })

  it('a comment line is not checked', () => {
    expect(codeLines("// '#fff' is the board's value\n * Fraunces 500\nconst a = 1")).toEqual([
      { line: 'const a = 1', number: 3 },
    ])
  })
})
