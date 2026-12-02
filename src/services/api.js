export async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Permintaan tidak dapat diproses.')
  return result
}
