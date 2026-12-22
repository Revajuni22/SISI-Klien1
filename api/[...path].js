import { Buffer } from 'node:buffer'
import process from 'node:process'

async function readRequestBody(request) {
  if (request.body !== undefined) {
    if (typeof request.body === 'string' || Buffer.isBuffer(request.body)) return request.body
    return JSON.stringify(request.body)
  }

  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  return Buffer.concat(chunks)
}

export default async function handler(request, response) {
  const backendUrl = process.env.API_BACKEND_URL
  if (!backendUrl) {
    response.status(503).json({ error: 'API_BACKEND_URL belum dikonfigurasi di Vercel.' })
    return
  }

  try {
    const backend = new URL(backendUrl)
    if (!['http:', 'https:'].includes(backend.protocol) || backend.pathname !== '/' || backend.search || backend.hash) {
      throw new Error('API_BACKEND_URL harus berupa URL origin backend tanpa path.')
    }

    const requestUrl = new URL(request.url, 'https://vercel.local')
    if (!requestUrl.pathname.startsWith('/api/')) {
      response.status(404).json({ error: 'Endpoint tidak ditemukan.' })
      return
    }

    const headers = new Headers()
    for (const name of ['accept', 'content-type', 'cookie']) {
      if (request.headers[name]) headers.set(name, request.headers[name])
    }

    const method = request.method || 'GET'
    const body = ['GET', 'HEAD'].includes(method) ? undefined : await readRequestBody(request)
    const upstream = await fetch(new URL(`${requestUrl.pathname}${requestUrl.search}`, backend.origin), {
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
    const cookie = upstream.headers.get('set-cookie')
    if (cookie) response.setHeader('set-cookie', cookie)

    response.end(Buffer.from(await upstream.arrayBuffer()))
  } catch (error) {
    console.error('Gagal meneruskan request ke API backend:', error)
    response.status(502).json({ error: 'API backend tidak dapat dihubungi.' })
  }
}
