import { createHash } from 'crypto'
import * as fs from 'fs'
import * as path from 'path'

const MAESTRO = path.join(__dirname, '../../.maestro')
const FILES = path.join(MAESTRO, 'files/receipts')
const flow = fs.readFileSync(path.join(MAESTRO, 'screens/receipt-files.yaml'), 'utf8')

const lookOf = (file: string) => {
  const bytes = fs.readFileSync(path.join(FILES, file))
  return `${bytes.length} bytes, ${createHash('sha256').update(bytes).digest('hex').slice(0, 12)}`
}

// The flow compares what Rose copied on the phone with these: so the copy is the committed file, byte for byte.
it('has a flow that knows each made-up file by its size and its bytes', () => {
  const looks = [...flow.matchAll(/FILE: (\S+), LOOK: '(?:photo|pdf), (.*)' \}/g)].map(([, file, look]) => [file, look])

  expect(new Set(looks.map(([file]) => file)).size).toBe(6)
  expect(looks).toEqual(looks.map(([file]) => [file, lookOf(file)]))
})

it('has one of just over 1 MB, for the flow that sets the limit to that', () => {
  const { size } = fs.statSync(path.join(FILES, 'rose-receipt-large.pdf'))
  expect(size).toBeGreaterThan(1024 * 1024)
  expect(size).toBeLessThan(2 * 1024 * 1024)
})
