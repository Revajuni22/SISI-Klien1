import assert from 'node:assert/strict'
import process from 'node:process'
import { test } from 'node:test'
import handler from './[...path].js'

function createResponse() {
  return {
    headers: {},
    statusCode: 200,
    status(code) {
      this.statusCode = code
      return this
    },
    json(data) {
      this.body = JSON.stringify(data)
      return this
    },
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value
    },
    end(body) {
      this.body = body
    },
  }
}

test('Vercel API proxy', async (t) => {
  const previousBackendUrl = process.env.API_BACKEND_URL
  const originalFetch = globalThis.fetch

  t.after(() => {
    if (previousBackendUrl === undefined) delete process.env.API_BACKEND_URL
    else process.env.API_BACKEND_URL = previousBackendUrl
    globalThis.fetch = originalFetch
  })

  await t.test('reports missing backend configuration', async () => {
    delete process.env.API_BACKEND_URL
    const response = createResponse()

    await handler({ method: 'GET', url: '/api/auth/me', headers: {} }, response)

    assert.equal(response.statusCode, 503)
    assert.match(response.body, /API_BACKEND_URL/)
  })

  await t.test('forwards API requests and session cookies', async () => {
    process.env.API_BACKEND_URL = 'https://api.example.com'
    let forwardedRequest
    globalThis.fetch = async (url, options) => {
      forwardedRequest = { url: String(url), options }
      return new Response('{"user":null}', {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'set-cookie': 'portal_session=abc; HttpOnly; SameSite=Strict; Path=/; Secure',
        },
      })
    }

    const response = createResponse()
    await handler({
      method: 'POST',
      url: '/api/auth/login?source=web',
      headers: { cookie: 'portal_session=old', 'content-type': 'application/json' },
      body: { identifier: 'student', password: 'passphrase' },
    }, response)

    assert.equal(forwardedRequest.url, 'https://api.example.com/api/auth/login?source=web')
    assert.equal(forwardedRequest.options.headers.get('cookie'), 'portal_session=old')
    assert.deepEqual(JSON.parse(forwardedRequest.options.body), {
      identifier: 'student',
      password: 'passphrase',
    })
    assert.match(response.headers['set-cookie'], /portal_session=abc/)
    assert.equal(response.statusCode, 200)
  })
})
