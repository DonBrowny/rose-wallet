/**
 * An Indian mobile number: ten digits, the first 6 to 9, with or without +91, 91 or 0 before it, and one space or dash
 * after the fifth digit. Not part of a longer number, so a 12-digit reference or a toll-free 1800 number is none.
 */
const MOBILE = /(?<![\d+])(?:\+91[\s-]?|91|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g

/** An e-mail address. A UPI ID (name@bank) has no dot after the @, so it is none. */
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g

/** The domain made for examples (RFC 2606). */
const ALLOWED_EMAIL = /@example\.com$/i

/** The mobile numbers and e-mail addresses in a text. There is no list of exceptions but example.com. */
export function findPersonalData(text: string): string[] {
  const mobiles = text.match(MOBILE) ?? []
  const emails = (text.match(EMAIL) ?? []).filter((email) => !ALLOWED_EMAIL.test(email))
  return [...mobiles, ...emails]
}
