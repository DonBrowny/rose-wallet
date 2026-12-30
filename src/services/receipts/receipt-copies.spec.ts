import { phonePath, resetPhone } from '@/test-utils/phone-files'
import * as fs from 'fs'
import * as path from 'path'
import { listReceiptCopies, RECEIPT_COPIES_FOLDER } from './receipt-copies'

jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)

const MODULE = path.join(__dirname, '../../../modules/rose-camera/android/src/main')
const kotlin = (file: string) => fs.readFileSync(path.join(MODULE, 'java/expo/modules/rosecamera', file), 'utf8')

beforeEach(resetPhone)

it('lists the plain copies, and none on a new phone', () => {
  expect(listReceiptCopies()).toEqual([])

  fs.mkdirSync(phonePath('no_backup', RECEIPT_COPIES_FOLDER))
  fs.writeFileSync(phonePath('no_backup', RECEIPT_COPIES_FOLDER, 'one'), 'plain')
  expect(listReceiptCopies()).toEqual(['one'])
})

it('is the folder that the native module fills, and lets the camera app write into', () => {
  expect(kotlin('ReceiptCopies.kt')).toContain(`const val RECEIPT_COPIES_FOLDER = "${RECEIPT_COPIES_FOLDER}"`)
  expect(kotlin('ReceiptCopies.kt')).toContain('File(context.noBackupFilesDir, RECEIPT_COPIES_FOLDER)')
  expect(fs.readFileSync(path.join(MODULE, 'res/xml/receipt_copies.xml'), 'utf8')).toContain(
    `path="../no_backup/${RECEIPT_COPIES_FOLDER}/"`
  )
})

it('is emptied at each start of the app', () => {
  expect(kotlin('RoseCameraPackage.kt')).toMatch(/onCreate\(.*\) = ReceiptCopies\(application\)\.deleteLeftovers\(\)/)
})
