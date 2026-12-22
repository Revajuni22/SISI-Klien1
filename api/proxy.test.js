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
  const previousSupabaseUrl = process.env.SUPABASE_URL
  const previousSupabaseKey = process.env.SUPABASE_SECRET_KEY
  const originalFetch = globalThis.fetch

  t.after(() => {
    if (previousSupabaseUrl === undefined) delete process.env.SUPABASE_URL
    else process.env.SUPABASE_URL = previousSupabaseUrl
    if (previousSupabaseKey === undefined) delete process.env.SUPABASE_SECRET_KEY
    else process.env.SUPABASE_SECRET_KEY = previousSupabaseKey
    globalThis.fetch = originalFetch
  })

  await t.test('reports missing Supabase configuration', async () => {
    delete process.env.SUPABASE_URL
    delete process.env.SUPABASE_SECRET_KEY
    const response = createResponse()

    await handler({ method: 'GET', url: '/api/auth/me', headers: {} }, response)

    assert.equal(response.statusCode, 503)
    assert.match(response.body, /SUPABASE_URL/)
  })

  await t.test('forwards API requests and session cookies to Supabase', async () => {
    process.env.SUPABASE_URL = 'https://project.example.supabase.co'
    process.env.SUPABASE_SECRET_KEY = 'test-secret'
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

    assert.equal(forwardedRequest.url, 'https://project.example.supabase.co/functions/v1/portal-api/api/auth/login?source=web')
    assert.equal(forwardedRequest.options.headers.get('cookie'), 'portal_session=old')
    assert.equal(forwardedRequest.options.headers.get('apikey'), 'test-secret')
    assert.equal(forwardedRequest.options.headers.has('authorization'), false)
    assert.deepEqual(JSON.parse(forwardedRequest.options.body), {
      identifier: 'student',
      password: 'passphrase',
    })
    const cookieHeader = response.headers['set-cookie']
    assert.match(Array.isArray(cookieHeader) ? cookieHeader[0] : cookieHeader, /portal_session=abc/)
    assert.equal(response.statusCode, 200)
  })
})
