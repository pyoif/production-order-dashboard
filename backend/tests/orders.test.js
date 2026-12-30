import { describe, it, expect, beforeEach, vi } from 'vitest'
import request from 'supertest'
import { createApp } from '../src/presentation/app.js'
import { SqliteOrderRepository } from '../src/infrastructure/SqliteOrderRepository.js'
import { validateOrderInput, validateStatus, ValidationError, ORDER_STATUSES } from '../src/domain/Order.js'
import { OrderService, NotFoundError } from '../src/application/OrderService.js'

let app
beforeEach(() => { app = createApp(new SqliteOrderRepository(':memory:')) })

const valid = { productName: 'Widget A', quantity: 100, dueDate: '2027-01-20' }
const create = (body = valid) => request(app).post('/api/orders').send(body)
async function seed(n, prefix = 'Part') {
  const created = []
  for (let i = 1; i <= n; i++) {
    const res = await create({ productName: `${prefix} ${i}`, quantity: i, dueDate: `2027-03-${String(i).padStart(2, '0')}` })
    created.push(res.body)
  }
  return created
}

describe('health and routing', () => {
  it('answers the health check', async () => {
    const res = await request(app).get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ ok: true })
  })
  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/nope')
    expect(res.status).toBe(404)
    expect(res.body.error).toBe('Not found')
  })
  it('returns 500 without leaking internals when the repository blows up', async () => {
    const broken = { list() { throw new Error('disk on fire') } }
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await request(createApp(broken)).get('/api/orders')
    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: 'Internal server error' })
    spy.mockRestore()
  })
})

describe('GET /api/orders', () => {
  it('returns an empty page when there are no orders', async () => {
    const res = await request(app).get('/api/orders')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ items: [], total: 0, page: 1, pageSize: 10 })
  })
  it('lists created orders with all fields', async () => {
    await create()
    await create({ productName: 'Gear', quantity: 5, dueDate: '2027-02-01' })
    const res = await request(app).get('/api/orders')
    expect(res.body.total).toBe(2)
    expect(res.body.items[0]).toMatchObject(valid)
    expect(res.body.items[0].status).toBe('Pending')
    expect(res.body.items[0].id).toBeTruthy()
  })
  it('filters by status', async () => {
    const [a] = await seed(3)
    await request(app).patch(`/api/orders/${a.id}`).send({ status: 'Completed' })
    expect((await request(app).get('/api/orders?status=Completed')).body.total).toBe(1)
    expect((await request(app).get('/api/orders?status=Pending')).body.total).toBe(2)
    expect((await request(app).get('/api/orders?status=In%20Progress')).body.total).toBe(0)
  })
  it('searches by product name substring', async () => {
    await seed(12)
    const res = await request(app).get('/api/orders?search=Part%201')
    expect(res.body.total).toBe(4)
    expect(res.body.items.every(o => o.productName.includes('Part 1'))).toBe(true)
  })
  it('searches by order id', async () => {
    const [a, b] = await seed(2)
    const res = await request(app).get(`/api/orders?search=${a.id}`)
    expect(res.body.total).toBe(1)
    expect(res.body.items[0].id).toBe(a.id)
    expect(res.body.items[0].id).not.toBe(b.id)
  })
  it('search with no match returns empty', async () => {
    await seed(2)
    const res = await request(app).get('/api/orders?search=zzz-no-match')
    expect(res.body).toMatchObject({ items: [], total: 0 })
  })
  it('combines status filter and search', async () => {
    const [a] = await seed(3)
    await request(app).patch(`/api/orders/${a.id}`).send({ status: 'Completed' })
    expect((await request(app).get('/api/orders?status=Completed&search=Part')).body.total).toBe(1)
    expect((await request(app).get('/api/orders?status=Pending&search=Part%201')).body.total).toBe(0)
  })
  it('sorts by due date ascending by default and descending on request', async () => {
    await create({ productName: 'Late', quantity: 1, dueDate: '2027-05-01' })
    await create({ productName: 'Early', quantity: 1, dueDate: '2027-01-01' })
    const asc = await request(app).get('/api/orders')
    expect(asc.body.items.map(o => o.productName)).toEqual(['Early', 'Late'])
    const desc = await request(app).get('/api/orders?sort=dueDate&order=desc')
    expect(desc.body.items.map(o => o.productName)).toEqual(['Late', 'Early'])
  })
  it('sorts by quantity ascending and descending', async () => {
    await seed(5)
    const asc = await request(app).get('/api/orders?sort=quantity&order=asc')
    expect(asc.body.items.map(o => o.quantity)).toEqual([1, 2, 3, 4, 5])
    const desc = await request(app).get('/api/orders?sort=quantity&order=desc')
    expect(desc.body.items.map(o => o.quantity)).toEqual([5, 4, 3, 2, 1])
  })
  it('falls back to due date ascending for unknown sort and order values', async () => {
    await create({ productName: 'Late', quantity: 9, dueDate: '2027-05-01' })
    await create({ productName: 'Early', quantity: 1, dueDate: '2027-01-01' })
    const res = await request(app).get('/api/orders?sort=bogus&order=sideways')
    expect(res.body.items.map(o => o.productName)).toEqual(['Early', 'Late'])
  })
  it('paginates with page and pageSize', async () => {
    await seed(12)
    const page1 = await request(app).get('/api/orders?page=1&pageSize=10&sort=quantity')
    expect(page1.body.items).toHaveLength(10)
    expect(page1.body).toMatchObject({ total: 12, page: 1, pageSize: 10 })
    const page2 = await request(app).get('/api/orders?page=2&pageSize=10&sort=quantity')
    expect(page2.body.items.map(o => o.quantity)).toEqual([11, 12])
    const beyond = await request(app).get('/api/orders?page=9&pageSize=10')
    expect(beyond.body.items).toEqual([])
    expect(beyond.body.total).toBe(12)
  })
  it('caps pageSize at 100 and floors page and pageSize', async () => {
    await seed(3)
    const capped = await request(app).get('/api/orders?pageSize=5000')
    expect(capped.body.pageSize).toBe(100)
    expect(capped.body.items).toHaveLength(3)
    const floored = await request(app).get('/api/orders?page=0&pageSize=0')
    expect(floored.body.page).toBe(1)
    expect(floored.body.pageSize).toBe(10)
    const negative = await request(app).get('/api/orders?page=-4&pageSize=-2')
    expect(negative.body.page).toBe(1)
    expect(negative.body.pageSize).toBe(1)
    const garbage = await request(app).get('/api/orders?page=abc&pageSize=xyz')
    expect(garbage.body).toMatchObject({ page: 1, pageSize: 10 })
  })
})

describe('POST /api/orders', () => {
  it('creates an order with Pending status and a generated id', async () => {
    const res = await create()
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ ...valid, status: 'Pending' })
    expect(res.body.id).toMatch(/^[0-9a-f-]{36}$/)
    expect((await request(app).get('/api/orders')).body.total).toBe(1)
  })
  it('trims the product name', async () => {
    const res = await create({ ...valid, productName: '  Widget A  ' })
    expect(res.status).toBe(201)
    expect(res.body.productName).toBe('Widget A')
  })
  it.each([
    ['quantity zero', { quantity: 0 }, /quantity/i],
    ['quantity negative', { quantity: -3 }, /quantity/i],
    ['quantity fractional', { quantity: 1.5 }, /quantity/i],
    ['quantity string', { quantity: '100' }, /quantity/i],
    ['quantity missing', { quantity: undefined }, /quantity/i],
    ['due date garbage', { dueDate: 'not-a-date' }, /due date/i],
    ['due date empty', { dueDate: '' }, /due date/i],
    ['due date wrong format', { dueDate: '20-01-2027' }, /due date/i],
    ['due date impossible month', { dueDate: '2027-13-01' }, /due date/i],
    ['due date impossible day', { dueDate: '2027-02-30' }, /due date/i],
    ['due date missing', { dueDate: undefined }, /due date/i],
    ['product name blank', { productName: '   ' }, /product name/i],
    ['product name empty', { productName: '' }, /product name/i],
    ['product name missing', { productName: undefined }, /product name/i],
    ['product name not a string', { productName: 42 }, /product name/i]
  ])('rejects %s with 400', async (_label, patch, pattern) => {
    const res = await create({ ...valid, ...patch })
    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(pattern)
    expect((await request(app).get('/api/orders')).body.total).toBe(0)
  })
  it('rejects an empty body', async () => {
    const res = await request(app).post('/api/orders').send({})
    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/product name/i)
  })
})

describe('PATCH /api/orders/:id', () => {
  it.each(ORDER_STATUSES)('accepts status %s', async (status) => {
    const created = (await create()).body
    const res = await request(app).patch(`/api/orders/${created.id}`).send({ status })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ id: created.id, status, productName: valid.productName })
  })
  it('rejects an unknown status with 400 and keeps the old one', async () => {
    const created = (await create()).body
    const res = await request(app).patch(`/api/orders/${created.id}`).send({ status: 'Nope' })
    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/status must be one of/i)
    expect((await request(app).get('/api/orders')).body.items[0].status).toBe('Pending')
  })
  it('rejects a missing status with 400', async () => {
    const created = (await create()).body
    expect((await request(app).patch(`/api/orders/${created.id}`).send({})).status).toBe(400)
  })
  it('returns 404 for a missing order', async () => {
    const res = await request(app).patch('/api/orders/missing').send({ status: 'Completed' })
    expect(res.status).toBe(404)
    expect(res.body.error).toMatch(/not found/i)
  })
})

describe('PUT /api/orders/:id', () => {
  it('edits product name, quantity and due date, keeping status', async () => {
    const created = (await create()).body
    await request(app).patch(`/api/orders/${created.id}`).send({ status: 'In Progress' })
    const res = await request(app).put(`/api/orders/${created.id}`)
      .send({ productName: 'Widget B', quantity: 12, dueDate: '2027-02-05' })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ id: created.id, productName: 'Widget B', quantity: 12, dueDate: '2027-02-05', status: 'In Progress' })
  })
  it.each([
    ['quantity zero', { quantity: 0 }],
    ['quantity negative', { quantity: -1 }],
    ['due date invalid', { dueDate: 'nope' }],
    ['product name blank', { productName: ' ' }]
  ])('rejects edit with %s', async (_label, patch) => {
    const created = (await create()).body
    const res = await request(app).put(`/api/orders/${created.id}`).send({ ...valid, ...patch })
    expect(res.status).toBe(400)
    expect((await request(app).get('/api/orders')).body.items[0]).toMatchObject(valid)
  })
  it('returns 404 for a missing order', async () => {
    const res = await request(app).put('/api/orders/missing').send(valid)
    expect(res.status).toBe(404)
  })
})

describe('DELETE /api/orders/:id', () => {
  it('deletes an order with 204 and removes it from the list', async () => {
    const created = (await create()).body
    expect((await request(app).delete(`/api/orders/${created.id}`)).status).toBe(204)
    expect((await request(app).get('/api/orders')).body.total).toBe(0)
  })
  it('returns 404 when deleting a missing or already deleted order', async () => {
    expect((await request(app).delete('/api/orders/missing')).status).toBe(404)
    const created = (await create()).body
    await request(app).delete(`/api/orders/${created.id}`)
    expect((await request(app).delete(`/api/orders/${created.id}`)).status).toBe(404)
  })
  it('only deletes the targeted order', async () => {
    const [a, b] = await seed(2)
    await request(app).delete(`/api/orders/${a.id}`)
    const list = await request(app).get('/api/orders')
    expect(list.body.total).toBe(1)
    expect(list.body.items[0].id).toBe(b.id)
  })
})

describe('domain validation', () => {
  it('accepts and normalises valid input', () => {
    expect(validateOrderInput({ productName: ' A ', quantity: 1, dueDate: '2027-01-01' }))
      .toEqual({ productName: 'A', quantity: 1, dueDate: '2027-01-01' })
  })
  it('throws ValidationError for missing input entirely', () => {
    expect(() => validateOrderInput()).toThrow(ValidationError)
    expect(() => validateOrderInput(null)).toThrow(ValidationError)
  })
  it('validates statuses', () => {
    for (const s of ORDER_STATUSES) expect(validateStatus(s)).toBe(s)
    expect(() => validateStatus('pending')).toThrow(ValidationError)
    expect(() => validateStatus(undefined)).toThrow(/Status must be one of/)
  })
})

describe('OrderService use cases', () => {
  it('throws NotFoundError for update, edit and remove of missing orders', () => {
    const service = new OrderService(new SqliteOrderRepository(':memory:'))
    expect(() => service.updateStatus('x', 'Completed')).toThrow(NotFoundError)
    expect(() => service.edit('x', valid)).toThrow(NotFoundError)
    expect(() => service.remove('x')).toThrow(NotFoundError)
  })
  it('creates through the repository port only', () => {
    const inserted = []
    const fakeRepo = { insert: o => { inserted.push(o); return o } }
    const service = new OrderService(fakeRepo)
    const order = service.create(valid)
    expect(order.status).toBe('Pending')
    expect(inserted).toHaveLength(1)
  })
})
