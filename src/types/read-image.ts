/** A part of an image, in pixels of the image. */
export interface ImageBox {
  x: number
  y: number
  width: number
  height: number
}

/** How sure the model is of a text, above 0 and up to 1. Absent when it does not say: that is not a low one. */
interface WithConfidence {
  confidence?: number
}

export interface ImageCharacter extends WithConfidence {
  text: string
  box: ImageBox
}

export interface ImageWord extends WithConfidence {
  text: string
  /**
   * Covers the boxes of all its characters, and not always all of the word: the first letter can be outside it. Add a
   * margin of a letter before you mark or crop it. It can also be too wide: a sign that was left out can still be inside
   * it.
   */
  box: ImageBox
  /**
   * From left to right. Their places inside the word are the model's estimate, up to half a letter off. Empty when the
   * model does not say where each one is.
   */
  characters: ImageCharacter[]
}

export interface ImageLine extends WithConfidence {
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
  /** A JPEG in the app's own storage. */
  path: string
  width: number
  height: number
}

/** How large a copy may be. What is left out has no limit; none is ever over 8 million pixels. */
export interface ImageLimits {
  maxWidth?: number
  maxPixels?: number
  /** For the longer side, whichever it is. */
  maxSide?: number
}

/**
 * NOT_AN_IMAGE: no image that Android can open. NO_SPACE: it is one, and there is no room for the copy of it.
 * READ_FAILED: everything else, also a file that ends too early.
 */
export type ImageReadErrorCode = 'NOT_AN_IMAGE' | 'NO_SPACE' | 'READ_FAILED'
