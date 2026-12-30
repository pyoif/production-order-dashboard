import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useOrdersStore } from '../src/presentation/stores/orders.js'
import { orderApi } from '../src/infrastructure/OrderApi.js'

vi.mock('../src/infrastructure/OrderApi.js', () => ({
  orderApi: { list: vi.fn(), create: vi.fn(), updateStatus: vi.fn(), edit: vi.fn(), remove: vi.fn() }
}))

const page = { items: [{ id: 'a1', productName: 'Widget', quantity: 3, status: 'Pending', dueDate: '2027-01-20' }], total: 1 }
let store
beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  store = useOrdersStore()
  orderApi.list.mockResolvedValue(page)
})

describe('orders store fetch', () => {
  it('loads items and total, toggling loading', async () => {
    let resolveList
    orderApi.list.mockReturnValue(new Promise(r => { resolveList = r }))
    const pending = store.fetch()
    expect(store.loading).toBe(true)
    resolveList(page)
    await pending
    expect(store.loading).toBe(false)
    expect(store.items).toEqual(page.items)
    expect(store.total).toBe(1)
    expect(store.error).toBe('')
  })
  it('sends pagination and sort, omitting empty filter and search', async () => {
    await store.fetch()
    expect(orderApi.list).toHaveBeenCalledWith({ page: 1, pageSize: 10, sort: 'dueDate', order: 'asc' })
  })
  it('includes status and search when set', async () => {
    store.status = 'Pending'; store.search = 'Wid'; store.page = 2; store.sort = 'quantity'; store.order = 'desc'
    await store.fetch()
    expect(orderApi.list).toHaveBeenCalledWith(
      { page: 2, pageSize: 10, sort: 'quantity', order: 'desc', status: 'Pending', search: 'Wid' })
  })
  it('records the error message and clears loading on failure', async () => {
    orderApi.list.mockRejectedValue(new Error('Network down'))
    await store.fetch()
    expect(store.error).toBe('Network down')
    expect(store.loading).toBe(false)
    expect(store.items).toEqual([])
  })
  it('clears a previous error on the next fetch', async () => {
    orderApi.list.mockRejectedValueOnce(new Error('boom'))
    await store.fetch()
    expect(store.error).toBe('boom')
    await store.fetch()
    expect(store.error).toBe('')
  })
})

describe('orders store actions', () => {
  it.each([
    ['create', () => store.create({ productName: 'A', quantity: 1, dueDate: '2027-01-01' }),
      () => expect(orderApi.create).toHaveBeenCalledWith({ productName: 'A', quantity: 1, dueDate: '2027-01-01' })],
    ['updateStatus', () => store.updateStatus('a1', 'In Progress'),
      () => expect(orderApi.updateStatus).toHaveBeenCalledWith('a1', 'In Progress')],
    ['edit', () => store.edit('a1', { productName: 'B', quantity: 2, dueDate: '2027-02-01' }),
      () => expect(orderApi.edit).toHaveBeenCalledWith('a1', { productName: 'B', quantity: 2, dueDate: '2027-02-01' })],
    ['remove', () => store.remove('a1'),
      () => expect(orderApi.remove).toHaveBeenCalledWith('a1')]
  ])('%s calls the api then refetches', async (_label, run, assertCall) => {
    orderApi.create.mockResolvedValue({}); orderApi.updateStatus.mockResolvedValue({})
    orderApi.edit.mockResolvedValue({}); orderApi.remove.mockResolvedValue(null)
    await run()
    assertCall()
    expect(orderApi.list).toHaveBeenCalledTimes(1)
    expect(store.error).toBe('')
  })
  it('records api errors from actions without refetching', async () => {
    orderApi.create.mockRejectedValue(new Error('Quantity must be a positive integer'))
    await store.create({ productName: 'A', quantity: 0, dueDate: '2027-01-01' })
    expect(store.error).toMatch(/quantity/i)
    expect(orderApi.list).not.toHaveBeenCalled()
  })
})
