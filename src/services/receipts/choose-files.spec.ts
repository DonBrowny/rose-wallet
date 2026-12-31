import { getDocumentAsync } from 'expo-document-picker'
import { chooseFiles } from './choose-files'

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }))

const picker = jest.mocked(getDocumentAsync)
const asset = (name: string, size = 1000) => ({
  uri: `content://documents/${name}`,
  name,
  size,
  mimeType: 'image/jpeg',
  lastModified: 0,
})
const chosen = (...assets: ReturnType<typeof asset>[]) => picker.mockResolvedValue({ canceled: false, assets })
const file = (name: string, size = 1000) => ({ uri: `content://documents/${name}`, name, size })

beforeEach(() => picker.mockReset())

it('offers images and PDFs, several at once, and copies nothing', async () => {
  chosen(asset('a.jpg', 5), asset('b.pdf', 7))

  expect(await chooseFiles(5)).toEqual({ files: [file('a.jpg', 5), file('b.pdf', 7)], leftOut: 0 })
  expect(picker).toHaveBeenCalledWith({
    type: ['image/*', 'application/pdf'],
    multiple: true,
    copyToCacheDirectory: false,
  })
})

it('takes the first ones in the picker’s order when more are chosen than fit, and says how many it left', async () => {
  chosen(asset('c.jpg'), asset('a.jpg'), asset('b.jpg'))

  expect(await chooseFiles(2)).toEqual({ files: [file('c.jpg'), file('a.jpg')], leftOut: 1 })
})

it('counts a file that is listed twice once, so it takes no other one’s place', async () => {
  chosen(asset('a.jpg'), asset('a.jpg'), asset('b.jpg'))

  expect(await chooseFiles(2)).toEqual({ files: [file('a.jpg'), file('b.jpg')], leftOut: 0 })
})

it('has nothing when the picker is closed, or was open already', async () => {
  picker.mockResolvedValue({ canceled: true, assets: null })
  expect(await chooseFiles(5)).toEqual({ files: [], leftOut: 0 })

  picker.mockRejectedValue(Object.assign(new Error('Different picking'), { code: 'ERR_PICKING_IN_PROGRESS' }))
  expect(await chooseFiles(5)).toEqual({ files: [], leftOut: 0 })
})

it('rejects with a name when the other app can’t say what was chosen', async () => {
  picker.mockRejectedValue(new Error('Failed to read document details'))

  await expect(chooseFiles(5)).rejects.toMatchObject({ name: 'ReceiptFileError', code: 'UNREADABLE' })
})
