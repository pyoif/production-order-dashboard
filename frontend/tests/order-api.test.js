import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { orderApi } from '../src/infrastructure/OrderApi.js'

const jsonResponse = (status, body) => ({
  status, ok: status >= 200 && status < 300,
  json: () => (body === undefined ? Promise.reject(new Error('no json')) : Promise.resolve(body))
})
beforeEach(() => { vi.stubGlobal('fetch', vi.fn()) })
afterEach(() => { vi.unstubAllGlobals() })

describe('orderApi adapter', () => {
  it('lists with a query string', async () => {
    fetch.mockResolvedValue(jsonResponse(200, { items: [], total: 0 }))
    await expect(orderApi.list({ page: 1, search: 'Wid get' })).resolves.toEqual({ items: [], total: 0 })
    expect(fetch).toHaveBeenCalledWith('/api/orders?page=1&search=Wid+get',
      { headers: { 'Content-Type': 'application/json' } })
  })
  it('creates with a JSON POST body', async () => {
    fetch.mockResolvedValue(jsonResponse(201, { id: 'a1' }))
    await orderApi.create({ productName: 'A', quantity: 1, dueDate: '2027-01-01' })
    expect(fetch).toHaveBeenCalledWith('/api/orders', {
      headers: { 'Content-Type': 'application/json' }, method: 'POST',
      body: JSON.stringify({ productName: 'A', quantity: 1, dueDate: '2027-01-01' })
    })
  })
  it('patches status and puts edits', async () => {
    fetch.mockResolvedValue(jsonResponse(200, {}))
    await orderApi.updateStatus('a1', 'Completed')
    expect(fetch).toHaveBeenLastCalledWith('/api/orders/a1', {
      headers: { 'Content-Type': 'application/json' }, method: 'PATCH',
      body: JSON.stringify({ status: 'Completed' })
    })
    await orderApi.edit('a1', { productName: 'B', quantity: 2, dueDate: '2027-02-01' })
    expect(fetch).toHaveBeenLastCalledWith('/api/orders/a1', {
      headers: { 'Content-Type': 'application/json' }, method: 'PUT',
      body: JSON.stringify({ productName: 'B', quantity: 2, dueDate: '2027-02-01' })
    })
  })
  it('returns null for a 204 delete without parsing a body', async () => {
    fetch.mockResolvedValue(jsonResponse(204))
    await expect(orderApi.remove('a1')).resolves.toBeNull()
    expect(fetch).toHaveBeenCalledWith('/api/orders/a1', {
      headers: { 'Content-Type': 'application/json' }, method: 'DELETE'
    })
  })
  it('throws the server error message on failure', async () => {
    fetch.mockResolvedValue(jsonResponse(400, { error: 'Quantity must be a positive integer' }))
    await expect(orderApi.create({})).rejects.toThrow('Quantity must be a positive integer')
  })
  it('falls back to the status code when the error body has no message', async () => {
    fetch.mockResolvedValue(jsonResponse(500, {}))
    await expect(orderApi.list({})).rejects.toThrow('Request failed (500)')
  })
  it('falls back to the status code when the error body is not JSON', async () => {
    fetch.mockResolvedValue(jsonResponse(502))
    await expect(orderApi.list({})).rejects.toThrow('Request failed (502)')
  })
})
