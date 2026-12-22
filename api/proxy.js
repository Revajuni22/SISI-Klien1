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
  response.setHeader('x-api-proxy', 'vercel-proxy')

  const backendUrl = (process.env.API_BACKEND_URL || '').trim()
  if (!backendUrl) {
    sendJson(response, 503, { error: 'API_BACKEND_URL belum dikonfigurasi di Vercel.' })
    return
  }

  let backend
  try {
    backend = new URL(backendUrl)
    if (!['http:', 'https:'].includes(backend.protocol) || backend.pathname !== '/' || backend.search || backend.hash) {
      throw new Error('API_BACKEND_URL harus berupa URL origin backend tanpa path.')
    }
  } catch {
    sendJson(response, 500, { error: 'Format API_BACKEND_URL tidak valid. Gunakan URL origin backend tanpa path /api.' })
    return
  }

  try {
    const requestUrl = new URL(request.url || '/', 'https://vercel.local')
    const targetPath = resolveTargetPath(requestUrl, request)
    if (!targetPath) {
      sendJson(response, 404, { error: 'Endpoint tidak ditemukan.' })
      return
    }

    const targetUrl = new URL(targetPath, backend.origin)
    if (targetUrl.origin !== backend.origin || !targetUrl.pathname.startsWith('/api/')) {
      sendJson(response, 404, { error: 'Endpoint tidak ditemukan.' })
      return
    }

    const headers = new Headers()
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
    console.error('Gagal meneruskan request ke API backend:', error)
    sendJson(response, 502, { error: 'API backend tidak dapat dihubungi.' })
  }
}
