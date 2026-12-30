import { phoneFiles, resetPhone } from '@/test-utils/phone-files'
import * as fs from 'fs'
import * as path from 'path'
import { createReceiptCopy, listReceiptCopies, RECEIPT_COPIES_FOLDER } from './receipt-copies'

jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)

beforeEach(resetPhone)

it('makes a copy in the folder that no backup takes, on a new phone too', async () => {
  expect(listReceiptCopies()).toEqual([])

  const copy = createReceiptCopy('a.pdf')
  await copy.write('plain')
  createReceiptCopy('b.pdf')

  expect(phoneFiles()).toEqual(['no_backup/receipt-copies/a.pdf', 'no_backup/receipt-copies/b.pdf'])
  expect(listReceiptCopies().sort()).toEqual(['a.pdf', 'b.pdf'])
})

it('has the name of the folder that the native module takes copies from, and deletes when the app starts', () => {
  const source = path.join(
    __dirname,
    '../../../modules/rose-pdf/android/src/main/java/expo/modules/rosepdf/RosePdfModule.kt'
  )
  const kotlin = fs.readFileSync(source, 'utf8')

  expect(kotlin).toContain(`const val COPIES_FOLDER = "${RECEIPT_COPIES_FOLDER}"`)
  expect(kotlin).toContain('File(context.noBackupFilesDir, COPIES_FOLDER)')
  expect(kotlin).toMatch(/OnCreate \{\s+runCatching \{ pdfs\.deleteCopies\(\) \}/)
})
