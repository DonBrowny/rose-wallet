import * as http from 'http'
import { startShareServer, type ShareRequest, type ShareServer, type ShareState } from './share-server'

const STATE: ShareState = {
  copies: 1,
  isRunning: true,
  front: 'com.rosewallet.app',
  isSeenBehind: true,
  recents: ['MainActivity'],
  offeredFor: ['image', 'untyped'],
  pendingMigrations: 0,
}

// Not fetch: Expo's Jest preset replaces it.
function post(url: string, body: string): Promise<{ status?: number; body: string }> {
  return new Promise((resolve, reject) => {
    const request = http.request(url, { method: 'POST', agent: false }, (response) => {
      let answer = ''
      response.on('data', (chunk) => (answer += chunk))
      response.on('end', () => resolve({ status: response.statusCode, body: answer }))
    })
    request.on('error', reject)
    request.end(body)
  })
}

let server: ShareServer
afterEach(() => server.close())

it('does what the flow asks for, and answers with what the phone is like then', async () => {
  const asked: ShareRequest[] = []
  server = await startShareServer(async (request) => {
    asked.push(request)
    return STATE
  })

  const answer = await post(server.url, '{"do":"share","file":"a.png","cold":true}')

  expect(asked).toEqual([{ do: 'share', file: 'a.png', cold: true }])
  expect(answer).toEqual({ status: 200, body: JSON.stringify(STATE) })
})

it('says why it could not, so the flow fails with the reason', async () => {
  server = await startShareServer(async () => {
    throw new Error('Android did not list a.png among its pictures.')
  })

  expect(await post(server.url, '{"do":"look"}')).toEqual({
    status: 500,
    body: 'Android did not list a.png among its pictures.',
  })
  expect((await post(server.url, 'no JSON')).status).toBe(500)
})
