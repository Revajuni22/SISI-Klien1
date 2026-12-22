import assert from 'node:assert/strict'
import { test } from 'node:test'
import { api } from './api.js'

test('api parses JSON responses', async (t) => {
  const originalFetch = globalThis.fetch
  t.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async () => new Response('{"user":null}', {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })

  assert.deepEqual(await api('/auth/me'), { user: null })
})

test('api explains non-JSON deployment responses', async (t) => {
  const originalFetch = globalThis.fetch
  t.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async () => new Response('<!DOCTYPE html>', {
    status: 404,
    headers: { 'x-api-proxy': 'supabase-edge-function' },
  })

  await assert.rejects(
    api('/auth/login'),
    /API mengembalikan respons bukan JSON \(HTTP 404\).*Edge Function portal-api/,
  )
})
