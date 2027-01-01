/** A name as it is compared: runs of spaces and line breaks are one space, no spaces at its ends, small letters. */
export function flatName(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase()
}

/**
 * Whether two texts are the same name: "DEMO  CAFE" and "demo cafe" are, as a bank that fills a name with spaces
 * writes it and as a template reads it. Only spaces are forgiven: "DEMOCAFE" and "DEMO CAFE 2" are other names.
 */
export function isSameName(left: string, right: string): boolean {
  return flatName(left) === flatName(right)
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Where a name stands in a text, whatever the spaces between its words are: "DEMO CAFE" finds "DEMO  CAFE". Capitals
 * don't matter, and every other character of the name is taken as it is. Null when the name is not there.
 *
 * It finds a name inside a longer word too ("CAFE" in "DEMOCAFE"), as indexOf() did: banks glue names to other text
 * ("InfoBIL*NEFT*IN00", "xxxxxxxxxx1007"), and a rule that letters and digits may not touch it lowered the count of
 * tools/sms-corpus (#278).
 */
export function findName(text: string, name: string): { index: number; length: number } | null {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return null
  const match = new RegExp(words.map(escapeRegExp).join('\\s+'), 'i').exec(text)
  return match ? { index: match.index, length: match[0].length } : null
}
