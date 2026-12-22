export async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  })

  const responseText = await response.text()
  let result
  try {
    result = JSON.parse(responseText)
  } catch {
    const viaProxy = response.headers.get('x-api-proxy') === 'vercel-proxy'
    const hint = viaProxy
      ? 'Proxy Vercel aktif, tetapi backend di API_BACKEND_URL mengembalikan respons bukan JSON. Periksa URL dan status layanan Render.'
      : 'Fungsi proxy /api/* belum tercapai di Vercel. Pastikan perubahan terbaru (vercel.json dan api/proxy.js) sudah di-push/redeploy dan Root Directory Vercel benar.'
    throw new Error(`API mengembalikan respons bukan JSON (HTTP ${response.status}). ${hint}`)
  }

  if (!response.ok) throw new Error(result.error || 'Permintaan tidak dapat diproses.')
  return result
}
