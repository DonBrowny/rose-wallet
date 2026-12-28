import * as fs from 'fs'
import * as path from 'path'
import { IMAGE_COPIES_FOLDER, noBackupDirectory, SHARED_IMAGES_FOLDER } from './screenshot-folders'

jest.mock('expo-file-system', () => ({
  Paths: { document: { uri: 'file:///data/user/0/com.rosewallet.app/files/' } },
  Directory: function (this: { uri: string }, address: string) {
    this.uri = address
  },
}))

it('is the folder that Android leaves out of every backup', () => {
  expect(noBackupDirectory().uri).toBe('file:///data/user/0/com.rosewallet.app/no_backup')
})

// Reset app deletes them by these names.
it.each([
  [
    'the text reader',
    'rose-text-reader',
    'rosetextreader/RoseTextReaderModule.kt',
    'COPIES_FOLDER',
    IMAGE_COPIES_FOLDER,
  ],
  ['the share sheet', 'rose-share', 'roseshare/SharedImage.kt', 'FOLDER', SHARED_IMAGES_FOLDER],
])('has the name that the native module of %s gives the folder of its copies', (_, module, file, constant, folder) => {
  const source = path.join(__dirname, '../../../modules', module, 'android/src/main/java/expo/modules', file)
  const kotlin = fs.readFileSync(source, 'utf8')
  expect(kotlin).toContain(`const val ${constant} = "${folder}"`)
  expect(kotlin).toContain(`File(context.noBackupFilesDir, ${constant})`)
})
