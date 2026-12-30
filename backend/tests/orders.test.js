import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import { createApp } from '../src/presentation/app.js'
import { SqliteOrderRepository } from '../src/infrastructure/SqliteOrderRepository.js'

let app
beforeEach(() => { app = createApp(new SqliteOrderRepository(':memory:')) })

describe('production orders API', () => {
  it('creates an order with Pending status', async () => {
    const res = await request(app).post('/api/orders').send({ productName: 'Widget A', quantity: 100, dueDate: '2027-01-20' })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ productName: 'Widget A', quantity: 100, status: 'Pending', dueDate: '2027-01-20' })
    expect(res.body.id).toBeTruthy()
    const list = await request(app).get('/api/orders')
    expect(list.body.total).toBe(1)
  })
  it('rejects non-positive quantity and invalid due date', async () => {
    const bad1 = await request(app).post('/api/orders').send({ productName: 'X', quantity: 0, dueDate: '2027-01-20' })
    expect(bad1.status).toBe(400); expect(bad1.body.error).toMatch(/quantity/i)
    const bad2 = await request(app).post('/api/orders').send({ productName: 'X', quantity: 5, dueDate: 'not-a-date' })
    expect(bad2.status).toBe(400); expect(bad2.body.error).toMatch(/due date/i)
    const bad3 = await request(app).post('/api/orders').send({ productName: ' ', quantity: 5, dueDate: '2027-01-20' })
    expect(bad3.status).toBe(400)
  })
  it('updates status, edits and deletes an order', async () => {
    const created = (await request(app).post('/api/orders').send({ productName: 'Gear', quantity: 10, dueDate: '2027-02-01' })).body
    const patched = await request(app).patch(`/api/orders/${created.id}`).send({ status: 'In Progress' })
    expect(patched.status).toBe(200); expect(patched.body.status).toBe('In Progress')
    const badStatus = await request(app).patch(`/api/orders/${created.id}`).send({ status: 'Nope' })
    expect(badStatus.status).toBe(400)
    const edited = await request(app).put(`/api/orders/${created.id}`).send({ productName: 'Gear v2', quantity: 12, dueDate: '2027-02-05' })
    expect(edited.body).toMatchObject({ productName: 'Gear v2', quantity: 12 })
    expect((await request(app).delete(`/api/orders/${created.id}`)).status).toBe(204)
    expect((await request(app).get('/api/orders')).body.total).toBe(0)
    expect((await request(app).patch('/api/orders/missing').send({ status: 'Completed' })).status).toBe(404)
  })
  it('filters, searches, sorts and paginates', async () => {
    for (let i = 1; i <= 12; i++) await request(app).post('/api/orders').send({ productName: `Part ${i}`, quantity: i, dueDate: `2027-03-${String(i).padStart(2,'0')}` })
    const page2 = await request(app).get('/api/orders?page=2&pageSize=10&sort=quantity&order=desc')
    expect(page2.body.total).toBe(12); expect(page2.body.items).toHaveLength(2); expect(page2.body.items[0].quantity).toBe(2)
    const search = await request(app).get('/api/orders?search=Part%201')
    expect(search.body.total).toBeGreaterThanOrEqual(2)
    const filtered = await request(app).get('/api/orders?status=Completed')
    expect(filtered.body.total).toBe(0)
  })
})
