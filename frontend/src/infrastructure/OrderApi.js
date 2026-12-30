// Infrastructure adapter: the only place that knows HTTP. Stores depend on this port shape.
async function request(path, options) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options })
  if (res.status === 204) return null
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`)
  return body
}
export const orderApi = {
  list: q => request(`/api/orders?${new URLSearchParams(q)}`),
  create: data => request('/api/orders', { method: 'POST', body: JSON.stringify(data) }),
  updateStatus: (id, status) => request(`/api/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  edit: (id, data) => request(`/api/orders/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  remove: id => request(`/api/orders/${id}`, { method: 'DELETE' })
}
