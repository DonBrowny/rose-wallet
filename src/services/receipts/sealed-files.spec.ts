import { phonePath, resetPhone } from '@/test-utils/phone-files'
import { sealedFilesOnThisComputer } from '@/test-utils/sealed-files'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { deriveKey, generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import * as fs from 'fs'
import { nativeSealedFiles } from './rose-sealed-files'
import { missingFiles, openSealed, sealBytes, SealedFileError, sealFile } from './sealed-files'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('./rose-sealed-files')

const FILE = `file://${phonePath('no_backup', 'receipts', 'a')}`
const failed = async (work: Promise<unknown>) => (await work.catch((error: unknown) => error)) as SealedFileError
let secret: string

beforeEach(() => {
  resetPhone()
  secret = generateSecret()
  setEncryptionSecret(secret)
  jest.mocked(nativeSealedFiles).mockReturnValue(sealedFilesOnThisComputer)
})

afterEach(() => jest.restoreAllMocks())

it('uses the key that message text is encrypted with', async () => {
  const seal = jest.spyOn(sealedFilesOnThisComputer, 'sealBytes')
  await sealBytes(Buffer.from('a receipt'), FILE)
  expect(Buffer.from(seal.mock.calls[0][2]).equals(Buffer.from(deriveKey(secret)))).toBe(true)
  expect(await openSealed(FILE)).toBe(Buffer.from('a receipt').toString('base64'))
})

it.each([
  ['LOST', 'LOST'],
  ['NO_SPACE', 'NO_SPACE'],
  ['FAILED', 'FAILED'],
  // An error that Expo makes itself, before the module has the call.
  ['ERR_UNEXPECTED', 'FAILED'],
])('throws a named error for %s, which has nothing of the secret', async (code, expected) => {
  jest
    .spyOn(sealedFilesOnThisComputer, 'sealFile')
    .mockRejectedValue(Object.assign(new Error('NotWrittenException'), { code }))
  const error = await failed(sealFile(FILE, `${FILE}b`))
  expect(error).toBeInstanceOf(SealedFileError)
  expect(error).toMatchObject({ code: expected, message: 'NotWrittenException' })
  expect(JSON.stringify([error.message, error.stack])).not.toContain(secret)
})

it('says that a file that is gone is LOST, and one that is there without a secret FAILED', async () => {
  expect(await failed(openSealed(FILE))).toMatchObject({ code: 'LOST' })
  await sealBytes(Buffer.from('a receipt'), FILE)
  storage.remove(MMKV_KEYS.APP.SMS_SECRET)
  expect(await failed(openSealed(FILE))).toMatchObject({ code: 'FAILED' })
})

it('names those of the files that are missing', async () => {
  await sealBytes(Buffer.from('a receipt'), FILE)
  expect(await missingFiles([FILE, `${FILE}b`])).toEqual([`${FILE}b`])
  expect(await missingFiles([])).toEqual([])
})

it('never says that a file is missing in a build that can’t tell, and keeps nothing there', async () => {
  jest.mocked(nativeSealedFiles).mockReturnValue(null)
  expect(await missingFiles([FILE])).toEqual([])
  expect(await failed(sealBytes(Buffer.from('a receipt'), FILE))).toMatchObject({ code: 'FAILED' })
  expect(fs.existsSync(phonePath('no_backup', 'receipts'))).toBe(false)
})
