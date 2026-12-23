/** The phone's messages could not be read. Not that there are none: an empty inbox is a read like any other. */
export class SmsReadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SmsReadError'
  }
}
