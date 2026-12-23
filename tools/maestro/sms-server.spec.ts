import * as http from 'http'
import { startSmsServer, type SmsServer } from './sms-server'

// Not fetch: Expo's Jest preset replaces it.
function ask(url: string, method: string): Promise<{ status?: number; body: string }> {
  return new Promise((resolve, reject) => {
    const request = http.request(url, { method, agent: false }, (response) => {
      let body = ''
      response.on('data', (chunk) => (body += chunk))
      response.on('end', () => resolve({ status: response.statusCode, body }))
    })
    request.on('error', reject)
    request.end()
  })
}

let server: SmsServer
afterEach(() => server.close())

it('sends the messages in order once it is asked to, and says how many are still to come', async () => {
  const sent: string[] = []
  const arrive: (() => void)[] = []
  server = await startSmsServer(['first', 'second'], (message) => {
    sent.push(message)
    return new Promise((resolve) => arrive.push(resolve))
  })

  expect(await ask(server.url, 'GET')).toEqual({ status: 200, body: '{"left":2}' })
  expect(sent).toEqual([])

  expect(await ask(server.url, 'POST')).toEqual({ status: 200, body: '{"left":2}' })
  expect(sent).toEqual(['first'])
  arrive[0]()
  expect(await ask(server.url, 'GET')).toEqual({ status: 200, body: '{"left":1}' })

  // Asked again, it does not send them again.
  await ask(server.url, 'POST')
  expect(sent).toEqual(['first', 'second'])
  arrive[1]()
  expect(await ask(server.url, 'GET')).toEqual({ status: 200, body: '{"left":0}' })
})

it('says why a message could not be sent', async () => {
  server = await startSmsServer(['first'], async () => {
    throw new Error('Only an emulator can be sent messages, not R58N1234.')
  })
  await ask(server.url, 'POST')

  expect(await ask(server.url, 'GET')).toEqual({
    status: 500,
    body: 'Only an emulator can be sent messages, not R58N1234.',
  })
})
