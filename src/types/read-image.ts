/** A part of an image, in pixels of the image. */
export interface ImageBox {
  x: number
  y: number
  width: number
  height: number
}

export interface ImageWord {
  text: string
  box: ImageBox
}

export interface ImageLine {
  text: string
  /** Covers the boxes of all its words. */
  box: ImageBox
  words: ImageWord[]
}

/** The text of an image, and where it is. */
export interface ReadImage {
  /** Of the image as it is shown: a photo that is stored on its side is upright here. */
  width: number
  height: number
  /** From top to bottom. Lines side by side come from left to right. Empty for an image without text. */
  lines: ImageLine[]
}

/** A smaller copy of an image. */
export interface ImageCopy {
  /** A JPEG in the app's cache. */
  path: string
  width: number
  height: number
}

/** NOT_AN_IMAGE: no image that Android can open. READ_FAILED: everything else, also a file that ends too early. */
export type ImageReadErrorCode = 'NOT_AN_IMAGE' | 'READ_FAILED'
