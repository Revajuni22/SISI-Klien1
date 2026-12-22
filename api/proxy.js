import { Buffer } from 'node:buffer'
import process from 'node:process'

function sendJson(response, status, payload) {
  if (typeof response.status === 'function' && typeof response.json === 'function') {
    response.status(status).json(payload)
    return
  }
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  response.end(JSON.stringify(payload))
}

async function readRequestBody(request) {
  if (request.body !== undefined) {
    if (typeof request.body === 'string' || Buffer.isBuffer(request.body)) return request.body
    return JSON.stringify(request.body)
  }

  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  return Buffer.concat(chunks)
}

function resolveTargetPath(requestUrl, request) {
  if (requestUrl.pathname === '/api/proxy') {
    const queryPath = request?.query?.path
    const rawPath = Array.isArray(queryPath)
      ? queryPath.join('/')
      : typeof queryPath === 'string'
        ? queryPath
        : requestUrl.searchParams.getAll('path').join('/')
    if (typeof rawPath !== 'string') return null
    const cleanPath = rawPath.trim().replace(/^\/+/, '')
    if (!cleanPath) return null

    const forwardParams = new URLSearchParams(requestUrl.searchParams)
    forwardParams.delete('path')
    const query = forwardParams.toString()
    return `/api/${cleanPath}${query ? `?${query}` : ''}`
  }

  if (!requestUrl.pathname.startsWith('/api/')) return null
  return `${requestUrl.pathname}${requestUrl.search}`
}

export default async function handler(request, response) {
  response.setHeader('x-api-proxy', 'supabase-edge-function')

  const supabaseUrl = (process.env.SUPABASE_URL || '').trim()
  const supabaseKey = (process.env.SUPABASE_SECRET_KEY || '').trim()
  if (!supabaseUrl || !supabaseKey) {
    sendJson(response, 503, { error: 'SUPABASE_URL dan SUPABASE_SECRET_KEY belum dikonfigurasi di Vercel.' })
    return
  }

  let supabase
  try {
    supabase = new URL(supabaseUrl)
    if (!['http:', 'https:'].includes(supabase.protocol) || supabase.pathname !== '/' || supabase.search || supabase.hash) {
      throw new Error('SUPABASE_URL harus berupa URL origin project tanpa path.')
    }
  } catch {
    sendJson(response, 500, { error: 'Format SUPABASE_URL tidak valid. Gunakan URL origin project Supabase.' })
    return
  }

  try {
    const requestUrl = new URL(request.url || '/', 'https://vercel.local')
    const targetPath = resolveTargetPath(requestUrl, request)
    if (!targetPath) {
      sendJson(response, 404, { error: 'Endpoint tidak ditemukan.' })
      return
    }

    const functionPath = `/functions/v1/portal-api${targetPath}`
    const targetUrl = new URL(`${functionPath}`, supabase.origin)
    if (targetUrl.origin !== supabase.origin || !targetUrl.pathname.startsWith('/functions/v1/portal-api/api/')) {
      sendJson(response, 404, { error: 'Endpoint tidak ditemukan.' })
      return
    }

    const headers = new Headers()
    headers.set('apikey', supabaseKey)
    for (const name of ['accept', 'content-type', 'cookie']) {
      if (request.headers?.[name]) headers.set(name, request.headers[name])
    }

    const method = (request.method || 'GET').toUpperCase()
    const body = ['GET', 'HEAD'].includes(method) ? undefined : await readRequestBody(request)
    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body,
      redirect: 'manual',
    })

    response.statusCode = upstream.status
    for (const name of ['content-type', 'cache-control', 'x-content-type-options']) {
      const value = upstream.headers.get(name)
      if (value) response.setHeader(name, value)
    }
    const setCookies = typeof upstream.headers.getSetCookie === 'function'
      ? upstream.headers.getSetCookie()
      : []
    if (setCookies.length > 0) {
      response.setHeader('set-cookie', setCookies)
    } else {
      const cookie = upstream.headers.get('set-cookie')
      if (cookie) response.setHeader('set-cookie', cookie)
    }

    response.end(Buffer.from(await upstream.arrayBuffer()))
  } catch (error) {
    console.error('Gagal meneruskan request ke Supabase Edge Function:', error)
    sendJson(response, 502, { error: 'Supabase Edge Function tidak dapat dihubungi.' })
  }
}
