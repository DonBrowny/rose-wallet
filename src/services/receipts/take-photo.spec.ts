import { requireOptionalNativeModule } from 'expo'
import { ReceiptFileError } from './receipt-file-error'
import { hasCamera, takePhoto, takeWaitingPhoto } from './take-photo'

jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: jest.fn() }))

const native = { hasCamera: jest.fn(), takePhoto: jest.fn(), takeWaitingPhoto: jest.fn() }
const PHOTO = 'file:///data/user/0/com.rosewallet.app/no_backup/receipt-copies/photo'

/** What expo-modules rejects with: an error with the code of the native exception. */
const nativeError = (code: string) => Object.assign(new Error('from Android'), { code })

beforeEach(() => {
  native.hasCamera.mockReset().mockReturnValue(true)
  native.takePhoto.mockReset().mockResolvedValue(PHOTO)
  native.takeWaitingPhoto.mockReset().mockResolvedValue(PHOTO)
  jest.mocked(requireOptionalNativeModule).mockReturnValue(native)
})

it('says beforehand whether the phone has a camera app', () => {
  expect(hasCamera()).toBe(true)
  native.hasCamera.mockReturnValue(false)
  expect(hasCamera()).toBe(false)
})

describe.each([
  ['takePhoto', takePhoto, native.takePhoto],
  ['takeWaitingPhoto', takeWaitingPhoto, native.takeWaitingPhoto],
])('%s', (_, take, call) => {
  it('resolves to the photo’s file', async () => {
    expect(await take()).toEqual({ uri: PHOTO })
  })

  it('resolves to nothing without a photo', async () => {
    call.mockResolvedValue(null)
    expect(await take()).toBeNull()
  })
})

it.each([
  ['NO_CAMERA_APP', 'NO_CAMERA_APP'],
  // An error that Expo makes itself, as when Rose has no window.
  ['ERR_MISSING_ACTIVITY', 'NO_CAMERA_APP'],
])('rejects with a name when no camera app answers (%s)', async (code, expected) => {
  native.takePhoto.mockRejectedValue(nativeError(code))

  const error = await takePhoto().catch((reason: unknown) => reason)
  expect(error).toBeInstanceOf(ReceiptFileError)
  expect(error).toMatchObject({ code: expected, message: 'from Android' })
})

it('has no camera in a build without the native module, and no crash', async () => {
  jest.mocked(requireOptionalNativeModule).mockReturnValue(null)

  expect(hasCamera()).toBe(false)
  expect(await takeWaitingPhoto()).toBeNull()
  await expect(takePhoto()).rejects.toMatchObject({ code: 'NO_CAMERA_APP' })
})
