import { light } from '@/theme/light'
import { readdirSync, readFileSync } from 'fs'
import path from 'path'

// The style rules of src/ui (see README.md): colours, font families, radii and shadows come from the
// theme. Layout numbers are allowed. Specs are not checked: they compare against theme values.

const root = __dirname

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

const rules: [string, RegExp | ((line: string) => boolean)][] = [
  ['hex colour', /['"`]#[0-9a-fA-F]{3,8}['"`]/],
  ['rgb or hsl colour', /\b(rgba?|hsla?)\(/],
  ['colour given by name', hasNamedColor],
  ['font family', /fontFamily\s*:\s*['"`]/],
  ['font weight', /fontWeight\s*:/],
  ['font size number', /fontSize\s*:\s*\d/],
  ['radius number', /[rR]adius\s*:\s*-?\d/],
  ['shadow or elevation', /(boxShadow\s*:\s*['"`]|shadow(Color|Opacity|Radius|Offset)\s*:|elevation\s*:\s*\d)/],
]

const files = sourceFiles(root)

describe('src/ui style rules', () => {
  it('finds the source files', () => {
    expect(files.length).toBeGreaterThan(0)
  })

  it.each(rules)('has no %s literal', (_, rule) => {
    const breaks = typeof rule === 'function' ? rule : (line: string) => rule.test(line)
    const offenders = files.flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line, index) => ({ line: line.trim(), at: `${path.relative(root, file)}:${index + 1}` }))
        .filter(({ line }) => !line.startsWith('//') && !line.startsWith('*') && breaks(line))
        .map(({ line, at }) => `${at}  ${line}`)
    )

    expect(offenders).toEqual([])
  })
})
