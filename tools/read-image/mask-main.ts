// Replaces the values in the reading of a real receipt, and lays their boxes out again, so that it can be a fixture.
// Development only.
//
//   pnpm --silent mask-reading <reading.json> <list.json> > tools/read-image/readings/masked/<name>.json
//
// The reading is the JSON of `pnpm device:read-image`. The list (MaskList) has the real values with their made-up ones.
// Both stay outside the repository.
import * as fs from 'fs'
import { format, resolveConfig } from 'prettier'
import { maskReading } from './mask-reading'

async function main([reading, list]: string[]): Promise<void> {
  if (!reading || !list) throw new Error('Usage: pnpm --silent mask-reading <reading.json> <list.json>')
  const read = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'))
  const style = await resolveConfig(__filename)
  process.stdout.write(
    await format(JSON.stringify(maskReading(read(reading), read(list))), { ...style, parser: 'json' })
  )
}

main(process.argv.slice(2)).catch((error: Error) => {
  console.error(error.message)
  process.exitCode = 1
})
