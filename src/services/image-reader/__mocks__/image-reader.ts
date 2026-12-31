// For a spec of code that reads images: jest.mock('@/services/image-reader/image-reader') uses this file. An image
// without text, until the spec says what is read.
import type { ImageCopy, ImageLimits, ReadImage } from '@/types/read-image'

export const isAvailable = jest.fn<boolean, []>(() => true)

export const readText = jest.fn<Promise<ReadImage>, [path: string]>(async () => ({
  width: 1080,
  height: 2400,
  lines: [],
}))

export const shrinkImage = jest.fn<Promise<ImageCopy>, [path: string, limits: ImageLimits]>(
  async (_, { maxWidth = 1080 }) => ({
    path: '/data/user/0/com.rosewallet.app/no_backup/image-copies/copy.jpg',
    width: maxWidth,
    height: Math.round((maxWidth * 2400) / 1080),
  })
)
