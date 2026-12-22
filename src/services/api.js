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
    throw new Error(
      `API mengembalikan respons bukan JSON (HTTP ${response.status}). Pastikan fungsi /api/* ter-deploy di Vercel dan API_BACKEND_URL mengarah ke backend Render.`,
    )
  }

  if (!response.ok) throw new Error(result.error || 'Permintaan tidak dapat diproses.')
  return result
}
