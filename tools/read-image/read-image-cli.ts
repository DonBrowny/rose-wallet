// Pure helpers for `pnpm device:read-image`. No device or file access here, so the specs can cover them.
import type { ImageBox, ImageLine, ReadImage } from '@/types/read-image'

/** The dev-only link that reads the image of a run (src/app/dev/read-image.tsx). */
export function readImageUrl(run: string): string {
  return `rosewallet://dev/read-image?run=${run}`
}

const box = ({ x, y, width, height }: ImageBox) => `{ "x": ${x}, "y": ${y}, "width": ${width}, "height": ${height} }`

function lineJson({ text, box: lineBox, words }: ImageLine): string {
  const wordRows = words.map((word) => `        { "text": ${JSON.stringify(word.text)}, "box": ${box(word.box)} }`)
  return [
    '    {',
    `      "text": ${JSON.stringify(text)},`,
    `      "box": ${box(lineBox)},`,
    wordRows.length ? `      "words": [\n${wordRows.join(',\n')}\n      ]` : '      "words": []',
    '    }',
  ].join('\n')
}

/** What was read as JSON that a person can check: each word on a row of its own, with its box. */
export function readingJson({ width, height, lines }: ReadImage): string {
  const rows = lines.length ? `[\n${lines.map(lineJson).join(',\n')}\n  ]` : '[]'
  return `{\n  "width": ${width},\n  "height": ${height},\n  "lines": ${rows}\n}\n`
}
