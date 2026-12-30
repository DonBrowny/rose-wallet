// Makes the PDFs of .maestro/files/receipts. Development only.
//
//   pnpm receipt-pdfs
//   pnpm receipt-pdfs many <pages> <megabytes> <file>    a large one for a measurement: never commit it
//
// After a change to a PDF, record what is drawn of it again: see .maestro/files/receipts/README.md.
import * as fs from 'fs'
import * as path from 'path'
import { manyPages, PDFS } from './pdfs'

const OUT_DIR = path.join(__dirname, '../../.maestro/files/receipts')
const [command, pages, megabytes, file] = process.argv.slice(2)

if (command === 'many') {
  const bytes = manyPages(Number(pages), (Number(megabytes) * 1_000_000) / Number(pages))
  fs.writeFileSync(file, bytes)
  console.log(`${file}: ${pages} pages, ${bytes.length} bytes`)
} else {
  for (const [name, bytes] of Object.entries(PDFS)) {
    fs.writeFileSync(path.join(OUT_DIR, name), bytes)
    console.log(`${name}: ${bytes.length} bytes`)
  }
}
