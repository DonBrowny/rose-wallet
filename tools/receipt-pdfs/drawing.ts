// What is drawn on a page, in PDF's own operators. The origin is at the foot of the page, on the left.

type Color = readonly [red: number, green: number, blue: number]

const INK: Color = [0.13, 0.12, 0.11]

const escaped = (text: string) => text.replace(/[\\()]/g, '\\$&')

export function text(x: number, y: number, size: number, words: string, { bold = false, color = INK } = {}): string {
  return `BT ${color.join(' ')} rg /${bold ? 'Bold' : 'Regular'} ${size} Tf ${x} ${y} Td (${escaped(words)}) Tj ET`
}

export function block(x: number, y: number, width: number, height: number, color: Color): string {
  return `${color.join(' ')} rg ${x} ${y} ${width} ${height} re f`
}

export function line(x: number, y: number, width: number): string {
  return block(x, y, width, 0.8, [0.7, 0.68, 0.65])
}
