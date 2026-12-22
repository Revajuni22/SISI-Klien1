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
    const viaProxy = response.headers.get('x-api-proxy') === 'supabase-edge-function'
    const hint = viaProxy
      ? 'Proxy Vercel aktif, tetapi backend mengembalikan respons bukan JSON. Periksa URL Supabase dan Edge Function portal-api.'
      : 'Fungsi proxy /api/* belum tercapai di Vercel. Pastikan perubahan terbaru sudah di-push/redeploy dan Root Directory Vercel benar.'
    throw new Error(`API mengembalikan respons bukan JSON (HTTP ${response.status}). ${hint}`)
  }

  if (!response.ok) throw new Error(result.error || 'Permintaan tidak dapat diproses.')
  return result
}
