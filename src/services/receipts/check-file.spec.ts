import type { ReceiptFileErrorCode } from '@/types/receipt-file'
import { requireOptionalNativeModule } from 'expo'
import * as fs from 'fs'
import * as path from 'path'
import { checkFile } from './check-file'
import { ReceiptFileError } from './receipt-file-error'

jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: jest.fn() }))

const native = { bringIn: jest.fn() }
const URI = 'content://documents/1'
const COPY = { uri: 'file:///data/user/0/com.rosewallet.app/no_backup/receipt-copies/a', kind: 'pdf', size: 2108 }

const REFUSALS: ReceiptFileErrorCode[] = [
  'TOO_LARGE',
  'NOT_IMAGE_OR_PDF',
  'UNREADABLE',
  'NO_SPACE',
  'FORBIDDEN_ADDRESS',
]

beforeEach(() => {
  native.bringIn.mockReset().mockResolvedValue(COPY)
  jest.mocked(requireOptionalNativeModule).mockReturnValue(native)
})

it('gives the copy, its kind and its counted size, and not what the other app says', async () => {
  expect(await checkFile({ uri: URI, name: 'photo.jpg', size: 1 })).toEqual(COPY)
})

it('has a limit of 50 MB, or a lower one for a flow', async () => {
  await checkFile({ uri: URI })
  await checkFile({ uri: URI }, 1024)

  expect(native.bringIn.mock.calls).toEqual([
    [URI, 50 * 1024 * 1024],
    [URI, 1024],
  ])
})

it.each<[string, ReceiptFileErrorCode]>([
  ...REFUSALS.map((code): [string, ReceiptFileErrorCode] => [code, code]),
  ['ERR_UNEXPECTED', 'UNREADABLE'],
])('rejects with the name of the refusal (%s)', async (code, expected) => {
  native.bringIn.mockRejectedValue(Object.assign(new Error('from Android'), { code }))

  const error = await checkFile({ uri: URI }).catch((reason: unknown) => reason)
  expect(error).toBeInstanceOf(ReceiptFileError)
  expect(error).toMatchObject({ code: expected })
})

it('knows every refusal of the native module by its name', () => {
  const source = '../../../modules/rose-camera/android/src/main/java/expo/modules/rosecamera/FileChecks.kt'
  const kotlin = fs.readFileSync(path.join(__dirname, source), 'utf8')

  expect(/enum class Refusal \{ (.*) \}/.exec(kotlin)?.[1].split(', ')).toEqual(REFUSALS)
})

it('refuses every file in a build without the native module', async () => {
  jest.mocked(requireOptionalNativeModule).mockReturnValue(null)
  await expect(checkFile({ uri: URI })).rejects.toMatchObject({ code: 'UNREADABLE' })
})
