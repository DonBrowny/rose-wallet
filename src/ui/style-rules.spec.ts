import { dark } from '@/theme/dark'
import { extraDark } from '@/theme/extra-dark'
import { light } from '@/theme/light'
import { readdirSync, readFileSync } from 'fs'
import path from 'path'

// The style rules of src/ui (see README.md): colours, font families, radii and shadows come from the
// theme. Layout numbers are allowed. Specs are not checked: they compare against theme values.
// CI runs this spec with the other tests (`pnpm test`), so a pull request that breaks a rule fails.

const root = __dirname

/**
 * The files in src/ui that may call useUnistyles(), each with its reason. Styles read the theme inside
 * StyleSheet.create; a file goes here only when a value has to reach a prop in render. Add the file and
 * the reason in the same pull request that needs it.
 */
const USE_UNISTYLES_ALLOWED: Record<string, string> = {
  'atoms/icon/icon.tsx': 'A Lucide icon takes its colour as a prop, and Icon is the one place that resolves it.',
  'organisms/coachmark-layer/coachmark-layer.tsx':
    'It reads the name of the theme, not a style: an open tip is measured again when the theme changes.',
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
  ['hex colour', /['"`]#[0-9a-fA-F]{3,8}['"`]/],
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
  'components/ui/input/input.tsx': 'Old, and no screen uses it: #126 removes it.',
}

// `import { TextInput }`, also renamed or among other names, and `RN.TextInput` from a namespace import. Types are fine.
function usesTextInput(source: string): boolean {
  const imported = [...source.matchAll(/import\s+(?!type\b)[^'"]*?\{([^}]*)\}\s*from/g)].some(([, names]) =>
    names.split(',').some((name) => /^\s*(TextInput|BottomSheetTextInput)\b/.test(name))
  )
  return imported || codeLines(source).some(({ line }) => /\w\.(TextInput|BottomSheetTextInput)\b/.test(line))
}

const files = sourceFiles(root).map((file) => ({
  name: path.relative(root, file).split(path.sep).join('/'),
  source: readFileSync(file, 'utf8'),
}))

describe('src/ui style rules', () => {
  it('finds the source files', () => {
    expect(files.length).toBeGreaterThan(0)
  })

  it.each(rules)('has no %s literal', (_, rule) => {
    const offenders = files.flatMap(({ name, source }) =>
      codeLines(source)
        .filter(({ line }) => breaks(rule, line))
        .map(({ line, number }) => `${name}:${number}  ${line}`)
    )

    expect(offenders).toEqual([])
  })

  it('calls useUnistyles only in the files listed with a reason', () => {
    const offenders = files
      .filter(({ name, source }) => importsUseUnistyles(source) && !(name in USE_UNISTYLES_ALLOWED))
      .map(({ name }) => name)

    expect(offenders).toEqual([])
  })

  it('lists only files that still call useUnistyles', () => {
    const stale = Object.keys(USE_UNISTYLES_ALLOWED).filter(
      (name) => !files.some((file) => file.name === name && importsUseUnistyles(file.source))
    )

    expect(stale).toEqual([])
  })
})

describe('text inputs', () => {
  const src = path.join(root, '..')
  const users = sourceFiles(src)
    .filter((file) => usesTextInput(readFileSync(file, 'utf8')))
    .map((file) => path.relative(src, file).split(path.sep).join('/'))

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
    'hex colour': ["backgroundColor: '#1c6cff',", 'color: "#fff",'],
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
