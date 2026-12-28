/** A part of an image, in pixels of the image. */
export interface ImageBox {
  x: number
  y: number
  width: number
  height: number
}

export interface ScreenshotImage {
  /** A file, or the image itself as `data:image/jpeg;base64,…`: a kept screenshot is decrypted in memory. */
  uri: string
  /** In pixels. */
  width: number
  height: number
}

/** Where Rose read each value, in pixels of the image. One it could not read is left out. */
export interface ScreenshotMarks {
  merchant?: ImageBox
  amount?: ImageBox
  /** The words that say what became of the payment: "Failed". Only where that is the reason for something. */
  status?: ImageBox
}

/** What Rose read in the image: said by TalkBack, which cannot read the image. What it could not read is left out. */
export interface ScreenshotReading {
  merchant?: string | null
  amount?: number | null
  /** With its time. */
  date?: Date | null
  /** "Failed", in the words of the receipt. */
  status?: string | null
}

/** A payment screenshot with what Rose read in it. */
export interface ReadScreenshot {
  image: ScreenshotImage
  /** The part that holds what was read, in pixels of the image. */
  crop: ImageBox
  marks: ScreenshotMarks
  reading: ScreenshotReading
}
