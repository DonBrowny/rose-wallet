import { phoneFiles, resetPhone } from '@/test-utils/phone-files'
import * as fs from 'fs'
import * as path from 'path'
import {
  createReceiptCopy,
  deletePlainCopy,
  listReceiptCopies,
  newReceiptCopyAddress,
  RECEIPT_COPIES_FOLDER,
  removeReceiptCopies,
} from './receipt-copies'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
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

it('deletes one copy, or all of them, and is not surprised when there is none', async () => {
  const [copy, other] = [createReceiptCopy('a.pdf'), createReceiptCopy('b.pdf')]
  deletePlainCopy(copy.uri)
  deletePlainCopy(copy.uri)
  deletePlainCopy(newReceiptCopyAddress())
  expect(listReceiptCopies()).toEqual(['b.pdf'])

  removeReceiptCopies()
  removeReceiptCopies()
  expect(other.exists).toBe(false)
  expect(phoneFiles()).toEqual([])
})

const MODULES = path.join(__dirname, '../../../modules')
const read = (file: string) => fs.readFileSync(path.join(MODULES, file), 'utf8')
const CAMERA = 'rose-camera/android/src/main'

it.each([
  ['rose-camera', `${CAMERA}/java/expo/modules/rosecamera/ReceiptCopies.kt`, 'RECEIPT_COPIES_FOLDER'],
  ['rose-pdf', 'rose-pdf/android/src/main/java/expo/modules/rosepdf/RosePdfModule.kt', 'COPIES_FOLDER'],
])('has the name that %s gives the folder', (_, file, constant) => {
  expect(read(file)).toContain(`const val ${constant} = "${RECEIPT_COPIES_FOLDER}"`)
  expect(read(file)).toContain(`File(context.noBackupFilesDir, ${constant})`)
})

it('is the folder that the camera app may write into', () => {
  expect(read(`${CAMERA}/res/xml/receipt_copies.xml`)).toContain(`path="../no_backup/${RECEIPT_COPIES_FOLDER}/"`)
})

// Emptying it in rose-pdf too would take the photo that waits after Android ended Rose behind the camera.
it('is emptied at each start of the app by rose-camera, which knows of the photo that waits, and only there', () => {
  expect(read(`${CAMERA}/java/expo/modules/rosecamera/RoseCameraPackage.kt`)).toMatch(
    /onCreate\(.*\) = ReceiptCopies\(application\)\.deleteLeftovers\(\)/
  )
  const pdf = 'rose-pdf/android/src/main/java/expo/modules/rosepdf'
  for (const file of fs.readdirSync(path.join(MODULES, pdf))) {
    expect(read(`${pdf}/${file}`)).not.toMatch(/OnCreate|deleteRecursively/)
  }
})
