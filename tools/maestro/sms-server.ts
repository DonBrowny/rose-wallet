// Lets a screen flow have its messages sent while it runs, with the app open (`# sms: <name> while-open`).
// The flow talks to it with .maestro/common/sms.js. It listens on this machine only.
import * as http from 'http'
import type { AddressInfo } from 'net'

export interface SmsServer {
  url: string
  /** Sends no further message. */
  close: () => void
}

/**
 * POST starts sending the messages, one after another, and does not wait for them. GET, like POST, answers with how
 * many have not arrived yet: `{ "left": 3 }`. Once one could not be sent, every answer is a 500 with the reason.
 */
export async function startSmsServer<T>(
  messages: readonly T[],
  send: (message: T) => Promise<void>
): Promise<SmsServer> {
  let left = messages.length
  let isStarted = false
  let isClosed = false
  let problem: string | undefined

  async function sendAll() {
    for (const message of messages) {
      if (isClosed) return
      await send(message)
      left -= 1
    }
  }

  const server = http.createServer((request, response) => {
    if (request.method === 'POST' && !isStarted) {
      isStarted = true
      sendAll().catch((error: Error) => (problem = error.message))
    }
    response.writeHead(problem ? 500 : 200, { 'Content-Type': 'application/json' })
    response.end(problem ?? JSON.stringify({ left }))
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => {
      isClosed = true
      server.close()
    },
  }
}
