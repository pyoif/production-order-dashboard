import { defineStore } from 'pinia'
import { orderApi } from '../../infrastructure/OrderApi.js'
export const useOrdersStore = defineStore('orders', {
  state: () => ({ items: [], total: 0, page: 1, pageSize: 10, status: '', search: '', sort: 'dueDate', order: 'asc', loading: false, error: '' }),
  actions: {
    async fetch() {
      this.loading = true; this.error = ''
      try {
        const q = { page: this.page, pageSize: this.pageSize, sort: this.sort, order: this.order }
        if (this.status) q.status = this.status
        if (this.search) q.search = this.search
        const data = await orderApi.list(q)
        this.items = data.items; this.total = data.total
      } catch (e) { this.error = e.message } finally { this.loading = false }
    },
    async act(fn) { this.error = ''; try { await fn(); await this.fetch() } catch (e) { this.error = e.message } },
    create(data) { return this.act(() => orderApi.create(data)) },
    updateStatus(id, status) { return this.act(() => orderApi.updateStatus(id, status)) },
    edit(id, data) { return this.act(() => orderApi.edit(id, data)) },
    remove(id) { return this.act(() => orderApi.remove(id)) }
  }
})
